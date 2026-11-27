from .models import CompletionEvent, QuestionStats
from .store import StatisticsStore


class StatisticsService:
    """Coordinate completion recording, validation, and statistics retrieval."""

    def __init__(self, store: StatisticsStore | None = None) -> None:
        """Initialize the service with an optional StatisticsStore instance."""
        self.store = store or StatisticsStore()

    def record_completion(
        self,
        user_id: str,
        question_id: str,
        attempts: int,
        time_spent: float,
    ) -> bool:
        """Validate a completion event and persist updated question statistics."""
        clean_user = user_id.strip()
        clean_question = question_id.strip()
        if not clean_user or not clean_question:
            raise ValueError("user_id and question_id must be non-empty")
        if attempts < 1 or time_spent < 0:
            raise ValueError("attempts must be >= 1 and time_spent must be >= 0")

        event = CompletionEvent(
            user_id=clean_user,
            question_id=clean_question,
            attempts=attempts,
            time_spent=time_spent,
        )
        return self.store.apply_completion(event)

    def get_statistics(self) -> list[QuestionStats]:
        """Return all stored question statistics and difficulty classifications."""
        return self.store.get_all_stats()