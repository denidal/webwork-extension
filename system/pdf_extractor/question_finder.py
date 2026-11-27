def find_questions(text: str) -> list[str]:
    questions: list[str] = []
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        if line.endswith("?") or line.lower().startswith(("q.", "question ", "exercise ")):
            questions.append(line)
    return questions