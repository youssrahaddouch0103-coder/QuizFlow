package ma.ensam.quizflow.session;

import jakarta.persistence.*;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

/**
 * Questions du public et idées : texte publié par un étudiant pendant qu'une question est ouverte.
 * Les autres étudiants votent pour les contributions qui les intéressent (un vote chacun).
 * Une idée peut aussi venir d'une synthèse de l'IA : elle regroupe plusieurs idées proches
 * (sourceCount), n'a pas d'auteur, et les idées regroupées pointent vers elle (mergedInto).
 */
@Entity
@Table(name = "contributions")
public class Contribution {

    @Id
    private UUID id;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "question_id", nullable = false)
    private String questionId;

    /** Auteur ; null pour une proposition issue d'une synthèse. */
    @Column(name = "participant_id")
    private UUID participantId;

    @Column(nullable = false, length = 300)
    private String text;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private boolean done;

    @Column(nullable = false)
    private boolean hidden;

    /** Proposition de synthèse qui a regroupé cette idée (null sinon). */
    @Column(name = "merged_into")
    private UUID mergedInto;

    /** Proposition de synthèse : nombre d'idées d'origine regroupées (null pour une idée d'étudiant). */
    @Column(name = "source_count")
    private Integer sourceCount;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "contribution_votes", joinColumns = @JoinColumn(name = "contribution_id"))
    @Column(name = "participant_id")
    private Set<UUID> voters = new HashSet<>();

    protected Contribution() {
    }

    public Contribution(UUID sessionId, String questionId, UUID participantId, String text) {
        this.id = UUID.randomUUID();
        this.sessionId = sessionId;
        this.questionId = questionId;
        this.participantId = participantId;
        this.text = text;
        this.createdAt = Instant.now();
    }

    /** Proposition de synthèse : soutenue d'office par ceux qui avaient voté pour l'une des idées regroupées. */
    public static Contribution synthesized(UUID sessionId, String questionId, String text, int sourceCount,
                                           Set<UUID> supporters) {
        Contribution c = new Contribution(sessionId, questionId, null, text);
        c.sourceCount = sourceCount;
        c.voters = new HashSet<>(supporters);
        return c;
    }

    /** Ajoute ou retire le vote d'un étudiant ; renvoie true si l'étudiant vote désormais pour cette contribution. */
    public boolean toggleVote(UUID participant) {
        if (voters.remove(participant)) {
            return false;
        }
        voters.add(participant);
        return true;
    }

    public UUID getId() { return id; }
    public UUID getSessionId() { return sessionId; }
    public String getQuestionId() { return questionId; }
    public UUID getParticipantId() { return participantId; }
    public String getText() { return text; }
    public Instant getCreatedAt() { return createdAt; }
    public boolean isDone() { return done; }
    public void setDone(boolean done) { this.done = done; }
    public boolean isHidden() { return hidden; }
    public void setHidden(boolean hidden) { this.hidden = hidden; }
    public Set<UUID> getVoters() { return voters; }
    public UUID getMergedInto() { return mergedInto; }
    public void setMergedInto(UUID mergedInto) { this.mergedInto = mergedInto; }
    public Integer getSourceCount() { return sourceCount; }
    /** Nombre d'idées d'étudiants représentées (1 pour une idée simple). */
    public int weight() { return sourceCount == null ? 1 : sourceCount; }
    /** Encore proposée au vote : ni masquée, ni regroupée dans une synthèse. */
    public boolean isActive() { return !hidden && mergedInto == null; }
    public int getVotes() { return voters.size(); }
}
