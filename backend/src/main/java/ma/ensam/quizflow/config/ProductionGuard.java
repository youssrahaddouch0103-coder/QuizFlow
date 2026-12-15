package ma.ensam.quizflow.config;

import jakarta.annotation.PostConstruct;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;
import java.net.URI;

/** Fail closed on production configuration errors. Never include secret values in errors. */
@Component
@Profile("prod")
public class ProductionGuard {
    private final Environment env;
    public ProductionGuard(Environment env) { this.env=env; }
    @PostConstruct
    public void validate() {
        secret("app.jwt.secret",32); secret("app.ai.internal-token",32);
        secret("app.email-verification.hmac-key",32); secret("spring.datasource.password",16);
        if (!"smtp".equals(env.getProperty("app.mail.mode"))) fail("app.mail.mode doit être smtp");
        required("spring.mail.host"); required("spring.mail.username"); required("spring.mail.password");
        String publicUrl=required("app.public-url");
        URI uri;
        try { uri=URI.create(publicUrl); } catch (IllegalArgumentException e) { throw new IllegalStateException("PUBLIC_URL invalide"); }
        if (!"https".equals(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null
            || uri.getQuery()!=null || uri.getFragment()!=null || (uri.getPath()!=null && !uri.getPath().isEmpty() && !uri.getPath().equals("/"))
            || uri.getHost().equals("localhost") || uri.getHost().equals("127.0.0.1")) fail("PUBLIC_URL doit être une origine HTTPS publique");
        String origins=required("app.cors.allowed-origins");
        for(String origin : origins.split(",")) {
            if (!origin.strip().equals(publicUrl.replaceAll("/$", ""))) fail("CORS_ORIGINS doit correspondre à PUBLIC_URL");
        }
        String mongo=required("spring.data.mongodb.uri");
        if (!mongo.matches("mongodb(?:\\+srv)?://[^/@]+:[^/@]+@.+")) fail("MongoDB doit exiger une authentification");
    }
    private String required(String key) { String value=env.getProperty(key); if(value==null || value.isBlank()) fail("Configuration requise : "+key); return value; }
    private void secret(String key,int length) { String value=required(key); String lower=value.toLowerCase(java.util.Locale.ROOT); if(value.length()<length || lower.contains("change-me") || lower.contains("changeme") || lower.contains("dev-secret")) fail("Secret de production invalide : "+key); }
    private static void fail(String message) { throw new IllegalStateException(message); }
}
