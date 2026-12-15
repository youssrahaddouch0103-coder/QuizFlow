package ma.ensam.quizflow.session;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface SessionDecisionRepository extends JpaRepository<SessionDecision, UUID> {
    List<SessionDecision> findBySessionIdOrderByConfirmedAtAsc(UUID sessionId);
    boolean existsBySessionIdAndQuestionId(UUID sessionId, String questionId);
}
