package ma.ensam.quizflow.auth;

import jakarta.validation.Valid;
import ma.ensam.quizflow.auth.AccountDtos.AccountView;
import ma.ensam.quizflow.auth.AccountDtos.PasswordChangeRequest;
import ma.ensam.quizflow.auth.AccountDtos.RenameRequest;
import ma.ensam.quizflow.auth.AuthDtos.AuthResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/account")
public class AccountController {

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    public AccountView view(@AuthenticationPrincipal TeacherPrincipal teacher) {
        return accounts.view(teacher.id());
    }

    @PatchMapping("/name")
    public AuthResponse rename(@AuthenticationPrincipal TeacherPrincipal teacher, @Valid @RequestBody RenameRequest req) {
        return accounts.rename(teacher.id(), req.displayName());
    }

    @PostMapping("/password")
    public AuthResponse changePassword(@AuthenticationPrincipal TeacherPrincipal teacher,
                                       @Valid @RequestBody PasswordChangeRequest req) {
        return accounts.changePassword(teacher.id(), req.currentPassword(), req.newPassword());
    }

    @PostMapping("/logout-others")
    public AuthResponse logoutOtherDevices(@AuthenticationPrincipal TeacherPrincipal teacher) {
        return accounts.logoutOtherDevices(teacher.id());
    }
}
