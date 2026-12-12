package ma.ensam.quizflow.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class TeacherAccountTest {

    @Test
    void changerLeMotDePasseInvalideLesAnciensJetons() {
        Teacher teacher = new Teacher("prof@example.test", "ancien", "Prof");
        teacher.markPasswordUnknown();
        long version = teacher.getAuthVersion();

        teacher.changePassword("nouveau");

        assertThat(teacher.getPasswordHash()).isEqualTo("nouveau");
        assertThat(teacher.isPasswordSet()).isTrue();
        assertThat(teacher.getAuthVersion()).isEqualTo(version + 1);
    }

    @Test
    void deconnecterLesAutresAppareilsChangeLaVersion() {
        Teacher teacher = new Teacher("prof@example.test", "hash", "Prof");
        long version = teacher.getAuthVersion();

        teacher.revokeSessions();
        teacher.rename("Nouveau nom");

        assertThat(teacher.getAuthVersion()).isEqualTo(version + 1);
        assertThat(teacher.getDisplayName()).isEqualTo("Nouveau nom");
        assertThat(teacher.isPasswordSet()).isTrue();
    }
}
