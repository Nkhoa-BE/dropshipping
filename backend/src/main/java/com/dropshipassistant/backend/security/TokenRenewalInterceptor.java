package com.dropshipassistant.backend.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.time.Instant;

@Component
public class TokenRenewalInterceptor implements HandlerInterceptor {

    public static final String NEW_TOKEN_HEADER = "X-New-Token";

    private final JwtService jwtService;
    private final long renewAfterSeconds;

    public TokenRenewalInterceptor(JwtService jwtService,
                                   @Value("${app.jwt.renew-after-seconds}") long renewAfterSeconds) {
        this.jwtService = jwtService;
        this.renewAfterSeconds = renewAfterSeconds;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication instanceof JwtAuthenticationToken jwtAuth) {
            Jwt jwt = jwtAuth.getToken();
            Instant issuedAt = jwt.getIssuedAt();
            if (issuedAt != null && issuedAt.plusSeconds(renewAfterSeconds).isBefore(Instant.now())) {
                Long userId = Long.valueOf(jwt.getSubject());
                response.setHeader(NEW_TOKEN_HEADER, jwtService.generateToken(userId));
            }
        }
        return true;
    }
}
