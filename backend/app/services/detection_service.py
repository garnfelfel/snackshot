"""Food detection service using Claude's vision API."""
import io
import json
import base64
from typing import Optional
import anthropic
from PIL import Image, ImageOps
from pydantic import BaseModel

# Images are resized so the longest side is at most this many pixels.
# Keeps requests well under the API's 10 MB image limit.
MAX_IMAGE_SIDE = 1600

# Maps alternative food names returned by the model to one canonical name.
# Keys and values are lowercase. Extend this table when the model returns
# a new variant of a food that should be treated as the same ingredient.
FOOD_SYNONYMS = {
    "red bell pepper": "bell pepper",
    "yellow bell pepper": "bell pepper",
    "green bell pepper": "bell pepper",
    "red pepper": "bell pepper",
    "cherry tomatoes": "cherry tomato",
    "red cherry tomato": "cherry tomato",
    "red cherry tomatoes": "cherry tomato",
    "tomatoes": "tomato",
    "salmon fillet": "salmon",
    "chicken breast": "chicken",
    "chicken meat": "chicken",
    "carrots": "carrot",
    "mushrooms": "mushroom",
    "onions": "onion",
    "beets": "beet",
}


def canonical_food_name(label: str) -> str:
    """Return the canonical lowercase name for a food label."""
    key = (label or "").strip().lower()
    return FOOD_SYNONYMS.get(key, key)


class DetectedItem(BaseModel):
    """A detected food item."""
    label: str
    confidence: float
    box_x: int
    box_y: int
    box_width: int
    box_height: int


class DetectionResult(BaseModel):
    """Result from detecting items in an image."""
    items: list[DetectedItem]


class DetectionService:
    """Service for detecting food items in images using Claude's vision."""

    _instance: Optional["DetectionService"] = None
    _client: Optional[anthropic.Anthropic] = None

    def __new__(cls):
        """Singleton pattern to ensure only one client instance."""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        """Initialize the detection service."""
        if self._client is None:
            self._client = anthropic.Anthropic()

    def detect_items(self, image_path: str) -> DetectionResult:
        """
        Detect food items in an image using Claude's vision.

        Args:
            image_path: Path to the image file

        Returns:
            DetectionResult with detected items
        """
        if self._client is None:
            raise RuntimeError("Client not initialized")

        # Resize and encode the image as JPEG
        image_data, media_type, scale_x, scale_y = self._prepare_image(image_path)

        # Call Claude with vision
        message = self._client.messages.create(
            model="claude-haiku-5-5",
            max_tokens=4096,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "image",
                            "source": {
                                "type": "base64",
                                "media_type": media_type,
                                "data": image_data,
                            },
                        },
                        {
                            "type": "text",
                            "text": """Analyze this image and detect all food items visible.
                            For each food item, provide:
                            1. The name of the food (e.g., "apple", "carrot", "pizza")
                            2. A confidence score from 0 to 1 (how sure you are it's that food)
                            3. Approximate bounding box in pixels (x, y, width, height where x,y is top-left)

                            Return the results as a JSON object with this structure:
                            {
                                "items": [
                                    {
                                        "label": "food name",
                                        "confidence": 0.95,
                                        "box_x": 100,
                                        "box_y": 150,
                                        "box_width": 80,
                                        "box_height": 90
                                    }
                                ]
                            }

                            If no food items are detected, return {"items": []}.
                            Only return the JSON, no other text."""
                        }
                    ],
                }
            ],
        )

        # Parse the response
        # The model may return thinking blocks before the answer; use the text block
        text_blocks = [block.text for block in message.content if block.type == "text"]
        if not text_blocks:
            raise ValueError("Detection response contained no text")
        response_text = text_blocks[0].strip()

        # Extract JSON if wrapped in markdown code blocks
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
            response_text = response_text.strip()

        try:
            result_dict = json.loads(response_text)
            items = []
            for item in result_dict.get("items", []):
                # Map boxes from the resized image back to the original image
                items.append(DetectedItem(
                    label=item["label"],
                    confidence=item["confidence"],
                    box_x=round(item["box_x"] * scale_x),
                    box_y=round(item["box_y"] * scale_y),
                    box_width=round(item["box_width"] * scale_x),
                    box_height=round(item["box_height"] * scale_y),
                ))
            # Keep one item per food name (the most confident box), so a food
            # the model reports several times in one photo is listed once
            best_by_label = {}
            for item in items:
                name = canonical_food_name(item.label)
                if not name:
                    continue  # skip entries the model returned without a name
                if name not in best_by_label or item.confidence > best_by_label[name].confidence:
                    best_by_label[name] = item.model_copy(update={"label": name})
            return DetectionResult(items=list(best_by_label.values()))
        except json.JSONDecodeError as e:
            raise ValueError(f"Failed to parse detection response: {e}\nResponse: {response_text}")

    @staticmethod
    def _prepare_image(image_path: str) -> tuple[str, str, float, float]:
        """
        Resize an image to fit the API limit and encode it as base64 JPEG.

        Args:
            image_path: Path to the image file

        Returns:
            Tuple of (base64 data, media type, x scale, y scale), where the scales
            convert coordinates in the resized image back to the original image.
        """
        with Image.open(image_path) as img:
            # Apply EXIF rotation so phone photos are upright
            img = ImageOps.exif_transpose(img).convert("RGB")
            orig_w, orig_h = img.size
            img.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
            new_w, new_h = img.size

            buffer = io.BytesIO()
            img.save(buffer, format="JPEG", quality=85)

        data = base64.standard_b64encode(buffer.getvalue()).decode("utf-8")
        return data, "image/jpeg", orig_w / new_w, orig_h / new_h


def get_detection_service() -> DetectionService:
    """Get or create the detection service singleton."""
    return DetectionService()
