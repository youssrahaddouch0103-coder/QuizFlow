from app.help import build_prompt, check, guide, mock_answer
from app.schemas import HelpRequest


def test_guide_is_packaged():
    assert "Rejoindre une session" in guide()


def test_prompt_contains_guide_and_clean_question():
    prompt = build_prompt(HelpRequest(question="Comment <b>rejoindre</b> ?", language="en"))
    assert "<guide>" in prompt and "anglais" in prompt
    assert "<b>" not in prompt


def test_check_keeps_answer_and_flags_empty():
    ok = check({"answer": "Scannez le QR code.", "found": True}, "m")
    assert ok.found and ok.answer == "Scannez le QR code."
    empty = check({"answer": "  "}, "m")
    assert not empty.found


def test_check_truncates_long_answers():
    assert len(check({"answer": "x" * 5000}, "m").answer) == 1200


def test_mock_finds_relevant_section():
    res = mock_answer(HelpRequest(question="Comment rejoindre une session avec le code ?"), "mock")
    assert res.found and "QR code" in res.answer


def test_mock_says_not_found():
    assert not mock_answer(HelpRequest(question="zzz qqq www"), "mock").found


import pytest


@pytest.mark.parametrize("question,language,expected", [
    ("how can i sign in", "en", "Log in"),
    ("comment je peux sign", "fr", "Se connecter"),
    ("كيف يمكنني تسجيل الدخول", "ar", "تسجيل الدخول"),
    ("how to sign up", "en", "Create an account"),
    ("I forgot my password", "en", "Forgot password"),
    ("نسيت كلمة المرور", "ar", "نسيت كلمة المرور"),
    ("how do I join a session", "en", "6-character"),
    ("Comment utiliser PowerPoint", "fr", "guide"),
    ("translate a question", "en", "Translate"),
])
def test_support_questions_work_without_external_model(question, language, expected):
    response = mock_answer(HelpRequest(question=question, language=language), "mock")
    assert response.found and expected in response.answer


@pytest.mark.parametrize("language", ["fr", "en", "ar"])
def test_out_of_scope_question_is_not_invented(language):
    response = mock_answer(HelpRequest(question="weather on Jupiter", language=language), "mock")
    assert not response.found
