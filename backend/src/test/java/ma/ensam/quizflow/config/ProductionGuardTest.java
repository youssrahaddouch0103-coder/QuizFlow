package ma.ensam.quizflow.config;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import static org.assertj.core.api.Assertions.*;
class ProductionGuardTest {
    private MockEnvironment valid() {
        return new MockEnvironment().withProperty("app.jwt.secret","a".repeat(48))
            .withProperty("app.ai.internal-token","b".repeat(48))
            .withProperty("app.email-verification.hmac-key","c".repeat(48))
            .withProperty("spring.datasource.password","d".repeat(24))
            .withProperty("app.mail.mode","smtp").withProperty("spring.mail.host","smtp.example.org")
            .withProperty("spring.mail.username","test").withProperty("spring.mail.password","secret")
            .withProperty("app.public-url","https://quizflow.example.org")
            .withProperty("app.cors.allowed-origins","https://quizflow.example.org")
            .withProperty("spring.data.mongodb.uri","mongodb://user:password@mongo:27017/db?authSource=admin");
    }
    @Test void acceptsProtectedConfiguration() { assertThatCode(() -> new ProductionGuard(valid()).validate()).doesNotThrowAnyException(); }
    @Test void refusesDevelopmentSecretsWithoutLeakingValue() {
        assertThatThrownBy(() -> new ProductionGuard(valid().withProperty("app.jwt.secret","dev-secret-change-me-".repeat(3))).validate())
            .isInstanceOf(IllegalStateException.class).hasMessageContaining("app.jwt.secret").hasMessageNotContaining("dev-secret-change-me");
    }
    @Test void refusesLogEmails() { assertThatThrownBy(() -> new ProductionGuard(valid().withProperty("app.mail.mode","log")).validate()).isInstanceOf(IllegalStateException.class); }
    @Test void refusesWildcardOrigins() { assertThatThrownBy(() -> new ProductionGuard(valid().withProperty("app.cors.allowed-origins","*")).validate()).isInstanceOf(IllegalStateException.class); }
    @Test void refusesAnonymousMongo() { assertThatThrownBy(() -> new ProductionGuard(valid().withProperty("spring.data.mongodb.uri","mongodb://mongo/db")).validate()).isInstanceOf(IllegalStateException.class); }
    @Test void refusesHttp() { assertThatThrownBy(() -> new ProductionGuard(valid().withProperty("app.public-url","http://quizflow.example.org")).validate()).isInstanceOf(IllegalStateException.class); }
}
