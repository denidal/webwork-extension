from dataclasses import dataclass
from typing import Literal

Difficulty = Literal["pending", "hard", "medium", "easy"]


@dataclass(frozen=True)
class CompletionEvent:
    user_id: str
    question_id: str
    attempts: int
    time_spent: float


@dataclass
class QuestionStats:
    question_id: str
    correct_users: int = 0
    total_attempts: int = 0
    total_time: float = 0.0
    avg_attempts: float = 0.0
    avg_time: float = 0.0
    difficulty: Difficulty = "pending"