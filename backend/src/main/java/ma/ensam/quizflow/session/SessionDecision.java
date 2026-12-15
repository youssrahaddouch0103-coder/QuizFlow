package ma.ensam.quizflow.session;

import jakarta.persistence.*;
import java.time.*;
import java.util.UUID;

@Entity
@Table(name = "session_decisions")
public class SessionDecision {
    @Id public UUID id;
    @Column(name="session_id", nullable=false) public UUID sessionId;
    @Column(name="question_id", nullable=false) public String questionId;
    @Column(name="option_id", nullable=false) public String optionId;
    @Column(name="option_label", nullable=false) public String optionLabel;
    @Column(nullable=false) public int votes;
    @Column(name="voting_snapshot", nullable=false) public String votingSnapshot;
    @Column(nullable=false, length=1000) public String decision;
    @Column(length=1000) public String action;
    @Column(length=120) public String responsible;
    @Column(name="due_date") public LocalDate dueDate;
    @Column(name="confirmed_at", nullable=false) public Instant confirmedAt;
    @Column(name="confirmed_by", nullable=false) public Long confirmedBy;
}
