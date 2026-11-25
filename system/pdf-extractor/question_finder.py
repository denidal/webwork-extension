def find_questions(text: str) -> list[str]:
    questions = []
    for line in text.splitlines():
        line = line.strip()
        if line.endswith("?") or line.lower().startswith(("q.", "question ", "exercise ")):
            questions.append(line)
    return questions