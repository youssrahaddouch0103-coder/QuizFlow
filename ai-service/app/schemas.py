"""Contrat d'entrée/sortie du service IA (identique aux DTO Java AiDtos)."""

from enum import Enum

from pydantic import BaseModel, Field


class ActivityType(str, Enum):
    QUIZ = "QUIZ"
    SONDAGE = "SONDAGE"


class ChoiceMode(str, Enum):
    UNIQUE = "UNIQUE"
    MULTIPLE = "MULTIPLE"


class GenerateRequest(BaseModel):
    text: str = Field(min_length=3, max_length=20000, description="Extrait de cours, ou simple sujet")
    type: ActivityType = ActivityType.QUIZ
    count: int = Field(default=3, ge=1, le=10)
    language: str = "fr"
    difficulty: str = "moyen"
    open: bool = Field(default=False, description="Questions ouvertes pour recueillir des idées (brainstorming)")


class GeneratedChoice(BaseModel):
    label: str
    correct: bool = False


class QuestionSource(BaseModel):
    """D'où vient la question dans le document importé (RAG)."""

    documentId: str | None = None
    documentName: str | None = None
    pages: list[int] = Field(default_factory=list)
    excerpt: str | None = None
    score: float | None = Field(default=None, description="Similarité entre la question et le passage (0 à 1)")


class GeneratedQuestion(BaseModel):
    text: str
    choiceMode: ChoiceMode = ChoiceMode.UNIQUE
    choices: list[GeneratedChoice]
    explanation: str | None = None
    source: QuestionSource | None = None


class GenerateResponse(BaseModel):
    questions: list[GeneratedQuestion]
    model: str


# ---------- Réponses courtes (correction) ----------


class Verdict(str, Enum):
    JUSTE = "JUSTE"
    PARTIEL = "PARTIEL"
    FAUX = "FAUX"


class AnswerToGrade(BaseModel):
    id: str = Field(max_length=20)
    text: str = Field(max_length=500)


class GradeRequest(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    expected: str = Field(min_length=1, max_length=200, description="Réponse attendue écrite par l'enseignant")
    answers: list[AnswerToGrade] = Field(max_length=200)


class Grade(BaseModel):
    id: str
    verdict: Verdict
    feedback: str | None = None


class GradeResponse(BaseModel):
    grades: list[Grade]
    model: str


# ---------- Révision de fin de quiz (explications) ----------


class ExplainItem(BaseModel):
    id: str = Field(max_length=64)
    question: str = Field(max_length=500)
    correctAnswer: str = Field(max_length=1300)


class ExplainRequest(BaseModel):
    language: str = "fr"
    items: list[ExplainItem] = Field(max_length=100)


class Explanation(BaseModel):
    id: str
    text: str


class ExplainResponse(BaseModel):
    explanations: list[Explanation]
    model: str


# ---------- Intelligence collective (synthèse des idées) ----------


class IdeaToSynthesize(BaseModel):
    id: str = Field(max_length=64)
    text: str = Field(max_length=300)
    votes: int = Field(default=0, ge=0)


class SynthesisRequest(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    language: str = "fr"
    ideas: list[IdeaToSynthesize] = Field(min_length=1, max_length=150)


class IdeaGroup(BaseModel):
    """Idées proches fusionnées en une seule proposition."""

    text: str
    ideaIds: list[str]


class SynthesisResponse(BaseModel):
    summary: str
    groups: list[IdeaGroup]
    model: str


# ---------- Public multilingue (traduction des échanges) ----------


class TextToTranslate(BaseModel):
    id: str = Field(max_length=20)
    text: str = Field(min_length=1, max_length=2000)


class TranslateRequest(BaseModel):
    language: str = "fr"
    texts: list[TextToTranslate] = Field(min_length=1, max_length=120)


class Translation(BaseModel):
    id: str
    text: str


class TranslateResponse(BaseModel):
    translations: list[Translation]
    model: str


# ---------- Aide de la page d'accueil ----------


class HelpRequest(BaseModel):
    question: str = Field(min_length=3, max_length=300)
    language: str = "fr"


class HelpResponse(BaseModel):
    answer: str
    found: bool
    model: str


# ---------- Documents (RAG) ----------


class DocumentStatus(str, Enum):
    PROCESSING = "PROCESSING"
    READY = "READY"
    FAILED = "FAILED"


class DocumentView(BaseModel):
    id: str
    filename: str
    title: str | None = None
    sizeBytes: int
    pages: int
    chunks: int
    status: DocumentStatus
    progress: int = 0
    error: str | None = None
    createdAt: str


class DocumentGenerateRequest(BaseModel):
    """Génération à partir d'un document de la bibliothèque. Sans sujet, on couvre tout le document."""

    topic: str | None = Field(default=None, max_length=200, description="Chapitre ou notion à cibler (facultatif)")
    type: ActivityType = ActivityType.QUIZ
    count: int = Field(default=3, ge=1, le=10)
    language: str = "fr"
    difficulty: str = "moyen"
    open: bool = False
