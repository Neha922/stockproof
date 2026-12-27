package com.stockproof.identity;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {
    private final JdbcClient db;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwtEncoder;

    public AuthController(JdbcClient db, PasswordEncoder encoder, JwtEncoder jwtEncoder) {
        this.db = db;
        this.encoder = encoder;
        this.jwtEncoder = jwtEncoder;
    }

    record Register(
            @NotBlank @Size(max = 150) String businessName,
            @NotBlank @Email @Size(max = 255) String email,
            @NotNull @Size(min = 8, max = 64) @Pattern(regexp = "[ -~]+") String password) {}

    record Login(@NotBlank String email, @NotBlank String password) {}

    // All three inserts succeed together or none of them do
    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public void register(@Valid @RequestBody Register r) {
        UUID businessId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        try {
            db.sql("INSERT INTO businesses (id, name) VALUES (?, ?)")
              .params(businessId, r.businessName()).update();
            db.sql("INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)")
              .params(userId, r.email().toLowerCase(Locale.ROOT), encoder.encode(r.password())).update();
            // role_id 1 = BUSINESS_ADMIN
            db.sql("INSERT INTO memberships (user_id, business_id, role_id) VALUES (?, ?, 1)")
              .params(userId, businessId).update();
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This email is already registered");
        }
    }

    @PostMapping("/login")
    public Map<String, String> login(@Valid @RequestBody Login l) {
        String email = l.email().toLowerCase(Locale.ROOT);
        var rows = db.sql("""
                SELECT u.id, u.password_hash, m.business_id, m.role_id
                FROM users u JOIN memberships m ON m.user_id = u.id
                WHERE lower(u.email) = ?
                """)
                .params(email)
                .query().listOfRows();

        // Same message for a wrong email and a wrong password
        if (rows.isEmpty() || !encoder.matches(l.password(), (String) rows.get(0).get("password_hash"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password");
        }

        var user = rows.get(0);
        var claims = JwtClaimsSet.builder()
                .subject(user.get("id").toString())
                .claim("businessId", user.get("business_id").toString())
                .claim("roleId", user.get("role_id"))
                .claim("email", email)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(3600))
                .build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return Map.of("token", token);
    }

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal Jwt jwt) {
        return jwt.getClaims();
    }
}