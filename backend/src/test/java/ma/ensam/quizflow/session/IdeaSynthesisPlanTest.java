package ma.ensam.quizflow.session;

import ma.ensam.quizflow.ai.AiDtos.IdeaGroup;
import ma.ensam.quizflow.ai.AiDtos.SynthesisResponse;
import ma.ensam.quizflow.session.SessionDtos.ContributionView;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class IdeaSynthesisPlanTest {

    @Test
    void keepsOnlyGroupsOfAtLeastTwoKnownUnusedIdeas() {
        SynthesisResponse response = new SynthesisResponse("  Deux idées fortes  ", List.of(
                new IdeaGroup("Plus d'exemples concrets", List.of("a", "b", "inconnue")),
                new IdeaGroup("Une seule idée", List.of("c")),
                new IdeaGroup("Réutilise a", List.of("a", "d")),
                new IdeaGroup("   ", List.of("c", "d")),
                new IdeaGroup("Travail en groupe", List.of("c", "d"))), "mock");

        IdeaSynthesisPlan plan = IdeaSynthesisPlan.of(response, List.of("a", "b", "c", "d"));

        assertThat(plan.summary()).isEqualTo("Deux idées fortes");
        assertThat(plan.merges()).extracting(IdeaSynthesisPlan.Merge::ideaIds)
                .containsExactly(List.of("a", "b"), List.of("c", "d"));
    }

    @Test
    void shortensTooLongTexts() {
        SynthesisResponse response = new SynthesisResponse("r".repeat(3000),
                List.of(new IdeaGroup("x".repeat(400), List.of("a", "b"))), "mock");
        IdeaSynthesisPlan plan = IdeaSynthesisPlan.of(response, List.of("a", "b"));
        assertThat(plan.summary()).hasSize(IdeaSynthesisPlan.MAX_SUMMARY);
        assertThat(plan.merges().get(0).text()).hasSize(IdeaSynthesisPlan.MAX_TEXT).endsWith("…");
    }

    @Test
    void mergedIdeasLeaveThePublicListButTheProposalKeepsTheirSupport() {
        UUID session = UUID.randomUUID();
        UUID ali = UUID.randomUUID();
        UUID sara = UUID.randomUUID();
        Contribution first = new Contribution(session, "q1", ali, "Plus d'exemples");
        first.toggleVote(sara);
        Contribution second = new Contribution(session, "q1", sara, "Des cas pratiques");
        Contribution proposal = Contribution.synthesized(session, "q1", "Plus d'exemples et de cas pratiques", 2, Set.of(sara));
        first.setMergedInto(proposal.getId());
        second.setMergedInto(proposal.getId());

        List<ContributionView> students = QuestionAggregates.contributions(List.of(first, second, proposal), false);
        assertThat(students).extracting(ContributionView::text).containsExactly("Plus d'exemples et de cas pratiques");
        assertThat(students.get(0).sourceCount()).isEqualTo(2);
        assertThat(students.get(0).votes()).isEqualTo(1);

        // L'enseignant voit aussi les idées d'origine, reliées à la proposition.
        assertThat(QuestionAggregates.contributions(List.of(first, second, proposal), true))
                .filteredOn(c -> c.mergedInto() != null).hasSize(2);
        assertThat(proposal.getParticipantId()).isNull();
        assertThat(proposal.weight()).isEqualTo(2);
    }
}
