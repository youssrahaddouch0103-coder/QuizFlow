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
