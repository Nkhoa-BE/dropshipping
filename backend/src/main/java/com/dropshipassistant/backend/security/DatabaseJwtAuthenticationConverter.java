package com.dropshipassistant.backend.security;

import com.dropshipassistant.backend.entity.User;
import com.dropshipassistant.backend.entity.enums.UserStatus;
import com.dropshipassistant.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
public class DatabaseJwtAuthenticationConverter implements Converter<Jwt, AbstractAuthenticationToken> {

    private final UserRepository userRepository;

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Long userId;
        try {
            userId = Long.valueOf(jwt.getSubject());
        } catch (NumberFormatException ex) {
            throw new InvalidBearerTokenException("Token không hợp lệ");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new InvalidBearerTokenException("Tài khoản không tồn tại"));

        // V2.4 dòng 20: token còn hạn của tài khoản đã xóa không dùng được nữa (401 như tài khoản không tồn tại)
        if (user.getStatus() == UserStatus.DELETED) {
            throw new InvalidBearerTokenException("Tài khoản không tồn tại");
        }
        if (user.getStatus() == UserStatus.LOCKED) {
            throw new LockedException("Tài khoản đã bị khóa");
        }

        List<SimpleGrantedAuthority> authorities =
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
        return new JwtAuthenticationToken(jwt, authorities, String.valueOf(user.getId()));
    }
}
