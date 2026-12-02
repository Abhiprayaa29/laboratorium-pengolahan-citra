"""Comprehensive integration test verifying all 14 operations across all 4 modules."""

import numpy as np
import pytest

from app.core.registry.registry import registry
from app.schemas.operation import OperationStatus


@pytest.fixture
def sample_rgb_image():
    """Create a 50x50 synthetic color image for algorithm testing."""
    img = np.zeros((50, 50, 3), dtype=np.uint8)
    # Red rectangle
    img[10:30, 10:30, 0] = 200
    # Green circle / patch
    img[20:40, 20:40, 1] = 180
    # Blue background gradient
    img[:, :, 2] = np.linspace(20, 150, 50, dtype=np.uint8)
    return img


def test_registry_contains_all_14_ready_operations():
    all_ops = registry.list_operations()
    # At least 14 registered operations from all modules
    ready_ops = [op for op in all_ops if op.status == OperationStatus.READY]
    assert len(ready_ops) >= 14
    op_ids = {op.id for op in ready_ops}
    expected_ids = {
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
    }
    assert expected_ids.issubset(op_ids)


@pytest.mark.parametrize(
    "operation_id,config",
    [
        # Modul 1
        ("intensity_grayscale", {"method": "luminance"}),
        ("intensity_grayscale", {"method": "average"}),
        ("intensity_negative", {}),
        ("intensity_sepia", {"intensity": 0.8}),
        ("intensity_brightness", {"beta": 40}),
        # Modul 2
        ("filter_blur", {"kernel_size": 5, "sigma": 1.5}),
        ("filter_sharpen", {"strength": 1.5}),
        ("filter_emboss", {"direction": "top_left"}),
        ("filter_sketch", {"blur_radius": 15}),
        # Modul 3
        ("morphology_erosion", {"kernel_size": 3, "iterations": 1}),
        ("morphology_dilation", {"kernel_size": 3, "iterations": 1}),
        ("geometry_mirroring", {"axis": "horizontal"}),
        # Modul 4
        ("segmentation_threshold", {"thresh": 128, "type": "binary"}),
        ("histogram_equalization", {}),
        ("edge_detection_sobel", {"kernel_size": 3, "thresh": 80}),
    ],
)
def test_each_operation_processes_successfully(sample_rgb_image, operation_id, config):
    op = registry.get(operation_id)
    assert op is not None, f"Operation '{operation_id}' not found in registry."

    output = op.process(sample_rgb_image.copy(), config)

    assert isinstance(output, np.ndarray)
    assert output.dtype == np.uint8
    assert output.shape[0] == sample_rgb_image.shape[0]
    assert output.shape[1] == sample_rgb_image.shape[1]
    # Value range check
    assert output.min() >= 0
    assert output.max() <= 255


def test_full_cross_module_pipeline_execution(sample_rgb_image):
    """Test a 4-stage pipeline combining operations from all 4 modules."""
    from app.core.engine.pipeline import PipelineEngine
    from app.schemas.pipeline import PipelineExecuteRequest, PipelineStepConfig

    steps = [
        PipelineStepConfig(step_id="step-1", operation_id="intensity_brightness", config={"beta": 15}),
        PipelineStepConfig(step_id="step-2", operation_id="filter_blur", config={"kernel_size": 3, "sigma": 1.0}),
        PipelineStepConfig(step_id="step-3", operation_id="geometry_mirroring", config={"axis": "horizontal"}),
        PipelineStepConfig(step_id="step-4", operation_id="segmentation_threshold", config={"thresh": 100}),
    ]

    req = PipelineExecuteRequest(
        image_base64="",
        steps=steps,
        include_intermediate_images=True,
        include_histograms=True,
    )

    response = PipelineEngine.execute(sample_rgb_image, req)

    assert response.success is True
    assert response.total_steps == 4
    assert response.executed_steps == 4
    assert len(response.stages) == 4
    for stage in response.stages:
        assert stage.error is None
        assert stage.image_base64 is not None
        assert stage.histogram is not None


def test_all_14_operations_have_valid_metadata_and_explanations():
    """Verify every one of the 14 operations has complete parameters and academic explanation fields."""
    expected_ids = {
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
    }
    for op_id in expected_ids:
        meta = registry.get(op_id).get_metadata()
        assert meta.name.strip() != ""
        assert meta.description.strip() != ""
        assert meta.explanation.pengertian.strip() != ""
        assert meta.explanation.tujuan.strip() != ""
        assert meta.explanation.cara_kerja.strip() != ""
        assert meta.explanation.rumus_matematis.strip() != ""
        assert meta.explanation.mengapa_seperti_ini.strip() != ""
        for param in meta.config_schema:
            assert param.name in meta.default_config
            assert param.label.strip() != ""


def test_mathematical_correctness_modul_1_2_4():
    """Verify mathematical accuracy of intensity, filter, and segmentation/edge operations."""
    # 1. Grayscale: pure green (0, 200, 0) -> luminance ~117, average ~67
    green_img = np.zeros((10, 10, 3), dtype=np.uint8)
    green_img[:, :, 1] = 200
    gray_lum = registry.get("intensity_grayscale").process(green_img, {"method": "luminance"})
    gray_avg = registry.get("intensity_grayscale").process(green_img, {"method": "average"})
    assert abs(int(gray_lum[5, 5, 0]) - int(round(0.587 * 200))) <= 1
    assert abs(int(gray_avg[5, 5, 0]) - 66) <= 1

    # 2. Negative: 255 - pixel
    neg = registry.get("intensity_negative").process(green_img, {})
    assert tuple(neg[5, 5]) == (255, 55, 255)

    # 3. Brightness: +60 with clipping at 255
    bright = registry.get("intensity_brightness").process(green_img, {"beta": 60})
    assert tuple(bright[5, 5]) == (60, 255, 60)

    # 4. Sepia: intensity=0 returns original, intensity=1 produces R > G > B on neutral gray
    neutral = np.full((10, 10, 3), 100, dtype=np.uint8)
    sepia_0 = registry.get("intensity_sepia").process(neutral, {"intensity": 0.0})
    assert np.array_equal(sepia_0, neutral)
    sepia_1 = registry.get("intensity_sepia").process(neutral, {"intensity": 1.0})
    assert sepia_1[5, 5, 0] > sepia_1[5, 5, 1] > sepia_1[5, 5, 2]

    # 5. Blur: reduces variance on checkerboard
    checker = np.zeros((20, 20, 3), dtype=np.uint8)
    checker[::2, ::2] = 255
    checker[1::2, 1::2] = 255
    blurred = registry.get("filter_blur").process(checker, {"kernel_size": 5, "sigma": 1.5})
    assert blurred.std() < checker.std()

    # 6. Emboss: kernel sum is 1, so uniform 100 + 128 bias = 228
    embossed = registry.get("filter_emboss").process(neutral, {"direction": "top_left"})
    assert int(embossed[5, 5, 0]) == 228

    # 7. Thresholding: binary output only contains {0, 255}
    grad = np.tile(np.linspace(0, 255, 20, dtype=np.uint8), (20, 1))
    grad_rgb = np.stack([grad, grad, grad], axis=2)
    thresh_out = registry.get("segmentation_threshold").process(grad_rgb, {"thresh": 128, "type": "binary"})
    assert set(np.unique(thresh_out)).issubset({0, 255})

    # 8. Equalization: stretches low-contrast range [100..120]
    low_contrast = np.tile(np.linspace(100, 120, 20, dtype=np.uint8), (20, 1))
    low_rgb = np.stack([low_contrast, low_contrast, low_contrast], axis=2)
    eq_out = registry.get("histogram_equalization").process(low_rgb, {})
    assert (int(eq_out.max()) - int(eq_out.min())) > (int(low_rgb.max()) - int(low_rgb.min()))

    # 9. Sobel Edge Detection: 0 on uniform, 255 on sharp step edge
    step_img = np.zeros((20, 20, 3), dtype=np.uint8)
    step_img[:, 10:] = 255
    edges = registry.get("edge_detection_sobel").process(step_img, {"kernel_size": 3, "thresh": 100})
    assert int(edges[10, 2, 0]) == 0
    assert int(edges[10, 10, 0]) == 255

