from .models import CompletionEvent, QuestionStats
from .store import StatisticsStore


class StatisticsService:
  def __init__(self, store: StatisticsStore | None = None) -> None:
    self.store = store or StatisticsStore()

  def record_completion(
      self,
      user_id: str,
      question_id: str,
      attempts: int,
      time_spent: float,
  ) -> bool:
    event = CompletionEvent(
        user_id=user_id,
        question_id=question_id,
        attempts=attempts,
        time_spent=time_spent,
    )
    return self.store.apply_completion(event)

  def get_statistics(self) -> list[QuestionStats]:
    return self.store.get_all_stats()