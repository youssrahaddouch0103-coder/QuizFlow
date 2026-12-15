import pytest
from app.config import load_settings

@pytest.fixture(autouse=True)
def production(monkeypatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("AI_INTERNAL_TOKEN", "x" * 48)
    monkeypatch.setenv("LLM_PROVIDER", "groq")
    monkeypatch.setenv("LLM_API_KEY", "test-not-a-real-key")

def test_valid_production():
    assert not load_settings().is_mock

def test_no_silent_mock_fallback(monkeypatch):
    monkeypatch.delenv("LLM_API_KEY")
    with pytest.raises(ValueError, match="provider and API key"):
        load_settings()

def test_no_explicit_mock_in_production(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "mock")
    with pytest.raises(ValueError):
        load_settings()

def test_requires_internal_token(monkeypatch):
    monkeypatch.setenv("AI_INTERNAL_TOKEN", "short")
    with pytest.raises(ValueError, match="internal AI token"):
        load_settings()

def test_local_demo_still_supported(monkeypatch):
    monkeypatch.delenv("APP_ENV")
    monkeypatch.delenv("LLM_API_KEY")
    assert load_settings().is_mock
