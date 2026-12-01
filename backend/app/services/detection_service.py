"""Food detection service using Claude's vision API."""
import json
import base64
from pathlib import Path
from typing import Optional
import anthropic
from pydantic import BaseModel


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

        # Read and encode the image
        image_data = self._encode_image(image_path)
        file_ext = Path(image_path).suffix.lower()
        media_type = self._get_media_type(file_ext)

        # Call Claude with vision
        message = self._client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=1024,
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
        response_text = message.content[0].text.strip()

        # Extract JSON if wrapped in markdown code blocks
        if response_text.startswith("```"):
            response_text = response_text.split("```")[1]
            if response_text.startswith("json"):
                response_text = response_text[4:]
            response_text = response_text.strip()

        try:
            result_dict = json.loads(response_text)
            items = [DetectedItem(**item) for item in result_dict.get("items", [])]
            return DetectionResult(items=items)
        except json.JSONDecodeError as e:
            raise ValueError(f"Failed to parse detection response: {e}\nResponse: {response_text}")

    @staticmethod
    def _encode_image(image_path: str) -> str:
        """
        Encode image file to base64.

        Args:
            image_path: Path to the image file

        Returns:
            Base64 encoded image data
        """
        with open(image_path, "rb") as f:
            return base64.standard_b64encode(f.read()).decode("utf-8")

    @staticmethod
    def _get_media_type(file_ext: str) -> str:
        """
        Get the media type for an image file extension.

        Args:
            file_ext: File extension (e.g., ".jpg")

        Returns:
            Media type (e.g., "image/jpeg")
        """
        media_types = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".webp": "image/webp",
        }
        return media_types.get(file_ext.lower(), "image/jpeg")


def get_detection_service() -> DetectionService:
    """Get or create the detection service singleton."""
    return DetectionService()
