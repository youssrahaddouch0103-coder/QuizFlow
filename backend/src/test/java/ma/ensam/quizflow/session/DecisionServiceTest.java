package ma.ensam.quizflow.session;
import com.fasterxml.jackson.databind.ObjectMapper;
import ma.ensam.quizflow.activity.ActivityEnums.*;
import ma.ensam.quizflow.common.ApiException;
import org.junit.jupiter.api.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;
class DecisionServiceTest {
    final SessionRepository sessions=mock(SessionRepository.class);
    final SessionService results=mock(SessionService.class);
    final SessionDecisionRepository saved=mock(SessionDecisionRepository.class);
    final ObjectMapper json=new ObjectMapper();
    final DecisionService service=new DecisionService(sessions,results,saved,json);
    final Session session=new Session("ABC123",1L,"a","Meeting",ActivityType.SONDAGE,1);
    SessionDtos.QuestionResult question(int votes) {
        return new SessionDtos.QuestionResult("q",1,"Priorité ?",QuestionKind.CHOIX,ChoiceMode.UNIQUE, votes, null,
            List.of(new SessionDtos.ChoiceResult("c","Atelier",false,votes,100,null)),null,null,null,null,null,null,null,null,null);
    }
    void fixture(int votes) {
        when(sessions.findByIdForUpdate(session.getId())).thenReturn(Optional.of(session));
        var summary = new SessionDtos.SessionSummary(session.getId(),"ABC123",SessionState.TERMINEE,"a","Meeting",ActivityType.SONDAGE,1,votes,session.getCreatedAt(),null);
        when(results.results(1L,session.getId())).thenReturn(new SessionDtos.ResultsView(summary,List.of(),List.of(question(votes))));
        when(saved.save(any())).thenAnswer(i->i.getArgument(0));
    }
    DecisionController.ConfirmRequest req(String option) { return new DecisionController.ConfirmRequest("q",option,"  Organiser un atelier  ","Inviter l’équipe","Sara",java.time.LocalDate.of(2027,1,15)); }
    @Test void preservesServerVoteSnapshotAndHumanConfirmation() throws Exception {
        fixture(7); var d=service.confirm(1L,session.getId(),req("c"));
        assertThat(d.votes).isEqualTo(7); assertThat(d.decision).isEqualTo("Organiser un atelier");
        assertThat(d.confirmedBy).isEqualTo(1L); assertThat(d.confirmedAt).isNotNull();
        assertThat(json.readTree(d.votingSnapshot).path("choices").get(0).path("count").asInt()).isEqualTo(7);
        assertThat(d.responsible).isEqualTo("Sara"); assertThat(d.dueDate).isEqualTo(java.time.LocalDate.of(2027,1,15));
    }
    @Test void blocksAnotherOwner() { fixture(7); assertThatThrownBy(()->service.confirm(2L,session.getId(),req("c"))).isInstanceOf(ApiException.class); verifyNoInteractions(saved); }
    @Test void cannotOverwriteConfirmedDecision() { fixture(7); when(saved.existsBySessionIdAndQuestionId(session.getId(),"q")).thenReturn(true); assertThatThrownBy(()->service.confirm(1L,session.getId(),req("c"))).isInstanceOf(ApiException.class).hasMessageContaining("déjà"); verify(saved,never()).save(any()); }
    @Test void refusesOptionFromAnotherVote() { fixture(7); assertThatThrownBy(()->service.confirm(1L,session.getId(),req("forged"))).isInstanceOf(ApiException.class); verify(saved,never()).save(any()); }
    @Test void refusesNoVotes() { fixture(0); assertThatThrownBy(()->service.confirm(1L,session.getId(),req("c"))).isInstanceOf(ApiException.class); verify(saved,never()).save(any()); }
    @Test void refusesOpenSession() { fixture(7); when(results.results(1L,session.getId())).thenThrow(ApiException.conflict("RESULTS_NOT_READY","Vote encore ouvert")); assertThatThrownBy(()->service.confirm(1L,session.getId(),req("c"))).isInstanceOf(ApiException.class); verifyNoInteractions(saved); }
}
