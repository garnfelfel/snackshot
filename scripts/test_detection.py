#!/usr/bin/env python3
"""Test Claude vision-based food detection on fridge photos."""
import sys
from pathlib import Path

# Add backend to path so we can import app modules
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))

from app.services.detection_service import get_detection_service


def test_detection(images_dir: str = "data/fridge_photos"):
    """
    Test Claude vision-based detection on images in a directory.

    Args:
        images_dir: Path to directory containing test images
    """
    images_path = Path(images_dir)
    if not images_path.exists():
        print(f"Error: {images_dir} directory not found")
        print("Please create it and add test fridge photos (jpg/png)")
        return

    image_files = list(images_path.glob("*.jpg")) + list(images_path.glob("*.png"))
    if not image_files:
        print(f"No images found in {images_dir}")
        return

    print(f"Found {len(image_files)} images in {images_dir}")
    print("Initializing Claude vision detection service...")
    service = get_detection_service()

    all_detections = {}

    for img_path in sorted(image_files):
        print(f"\n--- {img_path.name} ---")
        try:
            result = service.detect_items(str(img_path))

            if len(result.items) == 0:
                print("  No items detected")
            else:
                for item in result.items:
                    print(f"  - {item.label}: {item.confidence:.2f} (box: {item.box_x}, {item.box_y}, {item.box_width}x{item.box_height})")

                    # Track which foods were found across all images
                    if item.label not in all_detections:
                        all_detections[item.label] = []
                    all_detections[item.label].append((img_path.name, item.confidence))
        except Exception as e:
            print(f"  Error detecting items: {e}")

    # Summary
    print("\n" + "=" * 50)
    print("SUMMARY: Food items detected across all images")
    print("=" * 50)
    if all_detections:
        for item in sorted(all_detections.keys()):
            count = len(all_detections[item])
            avg_conf = sum(c for _, c in all_detections[item]) / count
            print(f"  {item}: found in {count} image(s), avg confidence: {avg_conf:.2f}")
    else:
        print("No items detected in any image")


if __name__ == "__main__":
    test_detection()
