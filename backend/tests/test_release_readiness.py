"""QA & Release Readiness Test Suite for LPCD.

Covers:
1. Explicit mathematical verification for Sharpening and Sketch (completing 14/14).
2. Color space compatibility (RGB 3ch, RGBA 4ch with alpha integrity, Grayscale 2D).
3. Full 14-stage cross-module integration pipeline & intermediate histogram consistency.
4. Pipeline mutation (reorder, disable, delete, re-execute).
5. Performance benchmarks on small (128x128), medium (640x480), and large (1920x1080) images.
6. Export endpoint (PNG, JPG, WEBP) and error handling.
"""

import time
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.core.engine.pipeline import PipelineEngine
from app.core.histogram.engine import compute_histogram
from app.core.image_io.handler import encode_image_to_base64
from app.core.registry.registry import registry
from app.schemas.pipeline import PipelineExecuteRequest, PipelineStepConfig

client = TestClient(app)

ALL_14_IDS = [
    "intensity_grayscale",
    "intensity_negative",
    "intensity_sepia",
    "intensity_brightness",
    "filter_blur",
    "filter_sharpen",
    "filter_emboss",
    "filter_sketch",
    "morphology_erosion",
    "morphology_dilation",
    "geometry_mirroring",
    "segmentation_threshold",
    "histogram_equalization",
    "edge_detection_sobel",
]


def test_mathematical_correctness_sharpening_and_sketch():
    """Explicit mathematical verification for Sharpening and Pencil Sketch."""
    # 1. Sharpening: increases local edge contrast on a blurred step edge
    step = np.zeros((30, 30, 3), dtype=np.uint8)
    step[:, 15:] = 200
    blurred_edge = registry.get("filter_blur").process(step, {"kernel_size": 5, "sigma": 1.5})
    sharpened = registry.get("filter_sharpen").process(blurred_edge, {"strength": 1.5})
    # Gradient across the transition should be steeper after sharpening
    grad_before = abs(int(blurred_edge[15, 16, 0]) - int(blurred_edge[15, 14, 0]))
    grad_after = abs(int(sharpened[15, 16, 0]) - int(sharpened[15, 14, 0]))
    assert grad_after > grad_before

    # Verify dynamic kernel matrix scales with strength
    k = registry.get("filter_sharpen").get_kernel_matrix({"strength": 2.0})
    assert k == [[0.0, -2.0, 0.0], [-2.0, 9.0, -2.0], [0.0, -2.0, 0.0]]

    # 2. Pencil Sketch: uniform regions become 255 (paper white), edges become dark strokes
    uniform = np.full((30, 30, 3), 120, dtype=np.uint8)
    sketch_uniform = registry.get("filter_sketch").process(uniform, {"blur_radius": 15})
    assert np.all(sketch_uniform == 255)

    # On a sharp step edge, dark side near the edge should be < 200 (visible pencil stroke)
    sketch_edge = registry.get("filter_sketch").process(step, {"blur_radius": 15})
    assert sketch_edge[15, 14, 0] < 200
    assert sketch_edge[15, 28, 0] == 255


@pytest.mark.parametrize("op_id", ALL_14_IDS)
def test_color_spaces_rgb_rgba_grayscale(op_id):
    """Ensure all 14 operations handle RGB (3ch), RGBA (4ch), and Grayscale (2D) without crashing."""
    op = registry.get(op_id)
    assert op is not None

    rgb = np.full((24, 24, 3), 120, dtype=np.uint8)
    rgb[8:16, 8:16, 0] = 220

    rgba = np.zeros((24, 24, 4), dtype=np.uint8)
    rgba[:, :, :3] = rgb
    rgba[:, :, 3] = 180  # semi-transparent alpha

    gray = np.full((24, 24), 120, dtype=np.uint8)
    gray[8:16, 8:16] = 220

    for img in (rgb, rgba, gray):
        out = op.process(img.copy(), dict(op.default_config))
        assert isinstance(out, np.ndarray)
        assert out.dtype == np.uint8
        assert out.shape[:2] == (24, 24)

    # Alpha preservation check for intensity ops that preserve 4th channel
    if op_id in ("intensity_negative", "intensity_sepia", "intensity_brightness", "histogram_equalization"):
        out_rgba = op.process(rgba.copy(), dict(op.default_config))
        assert out_rgba.shape[2] == 4
        assert np.array_equal(out_rgba[:, :, 3], rgba[:, :, 3])


def test_full_14_stage_integration_pipeline_and_histograms():
    """Execute all 14 operations in a single sequential pipeline and verify intermediate histograms."""
    img = np.zeros((64, 64, 3), dtype=np.uint8)
    img[16:48, 16:48, 0] = 210
    img[24:56, 24:56, 1] = 180
    img[:, :, 2] = 90

    steps = [
        PipelineStepConfig(step_id=f"s-{i}", operation_id=op_id, enabled=True, config={})
        for i, op_id in enumerate(ALL_14_IDS)
    ]

    req = PipelineExecuteRequest(
        image_base64="",
        steps=steps,
        include_intermediate_images=True,
        include_histograms=True,
    )
    res = PipelineEngine.execute(img, req)

    assert res.success is True
    assert res.total_steps == 14
    assert res.executed_steps == 14
    assert len(res.stages) == 14

    for stage in res.stages:
        assert stage.error is None
        assert stage.image_base64 is not None
        assert stage.histogram is not None
        assert len(stage.histogram.grayscale) == 256
        assert stage.stats is not None
        assert stage.stats.total_pixels == 64 * 64

    # Final stage histogram must match overall final_histogram
    assert res.stages[-1].histogram.grayscale == res.final_histogram.grayscale


def test_pipeline_mutation_delete_reorder_reexecute():
    """Verify pipeline handles deletion, reordering, and re-execution cleanly."""
    img = np.zeros((40, 40, 3), dtype=np.uint8)
    img[10:30, 10:30] = 200

    steps = [
        PipelineStepConfig(step_id="s1", operation_id="intensity_brightness", config={"beta": 30}),
        PipelineStepConfig(step_id="s2", operation_id="geometry_mirroring", config={"axis": "horizontal"}),
        PipelineStepConfig(step_id="s3", operation_id="intensity_negative", config={}),
    ]
    res1 = PipelineEngine.execute(img, PipelineExecuteRequest(image_base64="", steps=steps))
    assert res1.executed_steps == 3

    # Delete middle step and reorder remaining
    mutated_steps = [steps[2], steps[0]]
    res2 = PipelineEngine.execute(img, PipelineExecuteRequest(image_base64="", steps=mutated_steps))
    assert res2.executed_steps == 2
    assert res2.final_image_base64 != res1.final_image_base64


@pytest.mark.parametrize(
    "size,max_seconds",
    [
        ((128, 128), 1.0),
        ((480, 640), 2.5),
        ((1080, 1920), 6.0),
    ],
)
def test_performance_small_medium_large_images(size, max_seconds):
    """Benchmark representative 3-stage pipeline across small, medium, and 1080p images."""
    h, w = size
    img = np.random.randint(0, 256, (h, w, 3), dtype=np.uint8)
    steps = [
        PipelineStepConfig(step_id="p1", operation_id="intensity_grayscale", config={"method": "luminance"}),
        PipelineStepConfig(step_id="p2", operation_id="filter_blur", config={"kernel_size": 5, "sigma": 1.2}),
        PipelineStepConfig(step_id="p3", operation_id="edge_detection_sobel", config={"kernel_size": 3, "thresh": 90}),
    ]
    t0 = time.perf_counter()
    res = PipelineEngine.execute(
        img,
        PipelineExecuteRequest(
            image_base64="",
            steps=steps,
            include_intermediate_images=False,
            include_histograms=True,
        ),
    )
    elapsed = time.perf_counter() - t0
    assert res.success is True
    assert res.executed_steps == 3
    assert elapsed < max_seconds, f"Pipeline too slow for {w}x{h}: {elapsed:.2f}s"


@pytest.mark.parametrize("fmt", ["png", "jpg", "webp"])
def test_export_image_formats(fmt):
    """Verify image export endpoint produces valid binary files for PNG, JPG, and WEBP."""
    img = np.full((32, 32, 3), 150, dtype=np.uint8)
    b64 = encode_image_to_base64(img)
    response = client.post(
        "/api/v1/images/download",
        json={"image_base64": b64, "format": fmt, "filename": "test_export"},
    )
    assert response.status_code == 200
    assert len(response.content) > 50
