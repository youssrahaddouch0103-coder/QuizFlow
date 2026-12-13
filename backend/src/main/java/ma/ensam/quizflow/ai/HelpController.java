package ma.ensam.quizflow.ai;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Set;
import ma.ensam.quizflow.ai.AiDtos.HelpRequest;
import ma.ensam.quizflow.ai.AiDtos.HelpResponse;
import ma.ensam.quizflow.auth.AuthRateLimitService;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Assistant d'aide de la page d'accueil (public, sans compte) : répond aux questions des visiteurs
 * à partir du guide de QuizFlow. Nombre de questions limité par adresse réseau et au total.
 */
@RestController
@RequestMapping("/api/public/help")
public class HelpController {

    private static final Set<String> LANGUAGES = Set.of("fr", "en", "ar");

    private final AiClient ai;
    private final AuthRateLimitService limits;

    public HelpController(AiClient ai, AuthRateLimitService limits) {
        this.ai = ai;
        this.limits = limits;
    }

    @PostMapping
    public HelpResponse ask(@Valid @RequestBody HelpRequest req, HttpServletRequest http) {
        limits.consume("help-ip", http.getRemoteAddr(), 20, Duration.ofMinutes(10));
        limits.consume("help-all", "all", 600, Duration.ofHours(1));
        String language = req.language() != null && LANGUAGES.contains(req.language()) ? req.language() : "fr";
        return ai.help(new HelpRequest(req.question().strip(), language));
    }
}
