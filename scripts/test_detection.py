#!/usr/bin/env python3
"""Test YOLO detection on fridge photos."""
import sys
from pathlib import Path
from ultralytics import YOLO

# Add backend to path so we can import app modules
sys.path.insert(0, str(Path(__file__).parent.parent / "backend"))


def test_yolo(images_dir: str = "data/fridge_photos"):
    """
    Test YOLO detection on images in a directory.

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
    print("Loading YOLOv8 model...")
    model = YOLO("yolov8m.pt")

    all_detections = {}

    for img_path in sorted(image_files):
        print(f"\n--- {img_path.name} ---")
        results = model(str(img_path), conf=0.4)

        for result in results:
            if len(result.boxes) == 0:
                print("  No items detected")
            else:
                detections = []
                for box, cls_id, conf in zip(result.boxes.xyxy, result.boxes.cls, result.boxes.conf):
                    label = result.names[int(cls_id)]
                    confidence = float(conf)
                    detections.append((label, confidence))
                    print(f"  - {label}: {confidence:.2f}")

                # Track which foods were found across all images
                for label, conf in detections:
                    if label not in all_detections:
                        all_detections[label] = []
                    all_detections[label].append((img_path.name, conf))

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
    test_yolo()
