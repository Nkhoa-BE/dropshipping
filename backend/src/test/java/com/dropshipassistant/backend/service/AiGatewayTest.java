package com.dropshipassistant.backend.service;

import com.dropshipassistant.backend.client.AiEndpoint;
import com.dropshipassistant.backend.client.AiServiceClient;
import com.dropshipassistant.backend.client.AiServiceException;
import com.dropshipassistant.backend.entity.enums.AiFeature;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm tra mỗi lượt gọi AI ghi đúng 1 dòng log với success/errorCode đúng theo Contract V2.4.
 */
class AiGatewayTest {

    private static final Long USER_ID = 7L;

    private AiServiceClient client;
    private AiUsageLogger logger;
    private AiGateway gateway;

    @BeforeEach
    void setUp() {
        client = mock(AiServiceClient.class);
        logger = mock(AiUsageLogger.class);
        gateway = new AiGateway(client, logger);
    }

    @Test
    void success_logsOneSuccessRow() {
        when(client.post(eq(AiEndpoint.COMPLIANCE_CHECK), any(), eq(String.class))).thenReturn("OK");

        String result = gateway.call(USER_ID, AiEndpoint.COMPLIANCE_CHECK, "body", String.class);

        assertThat(result).isEqualTo("OK");
        verify(logger, times(1)).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_CHECK), eq(true), isNull(), anyInt());
    }

    @Test
    void aiError_logsAiServiceError_andRethrows() {
        when(client.post(any(), any(), any())).thenThrow(AiServiceException.error(null));

        assertThatThrownBy(() -> gateway.call(USER_ID, AiEndpoint.CONTENT_GENERATE, "b", String.class))
                .isInstanceOf(AiServiceException.class);
        verify(logger, times(1)).record(eq(USER_ID), eq(AiFeature.CONTENT_GENERATION), eq(false),
                eq("AI_SERVICE_ERROR"), anyInt());
    }

    @Test
    void unauthorized_logsAiUnauthorized() {
        when(client.post(any(), any(), any())).thenThrow(AiServiceException.unauthorized(null));

        assertThatThrownBy(() -> gateway.call(USER_ID, AiEndpoint.RESEARCH_SCORE, "b", String.class))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502));
        verify(logger, times(1)).record(eq(USER_ID), eq(AiFeature.PRODUCT_RESEARCH), eq(false),
                eq("AI_UNAUTHORIZED"), anyInt());
    }

    @Test
    void unavailable_logsAiServiceUnavailable() {
        when(client.post(any(), any(), any())).thenThrow(AiServiceException.unavailable(null));

        assertThatThrownBy(() -> gateway.call(USER_ID, AiEndpoint.COMPLIANCE_CHECK, "b", String.class))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(503));
        verify(logger, times(1)).record(eq(USER_ID), eq(AiFeature.COMPLIANCE_CHECK), eq(false),
                eq("AI_SERVICE_UNAVAILABLE"), anyInt());
    }

    @Test
    void validatorRejects_logsAiInvalidResponse_502() {
        when(client.post(any(), any(), any())).thenReturn("điểm ngoài khoảng");

        assertThatThrownBy(() -> gateway.call(USER_ID, AiEndpoint.RESEARCH_SCORE, "b", String.class,
                r -> { throw AiServiceException.invalidResponse(null); }))
                .isInstanceOfSatisfying(AiServiceException.class,
                        ex -> assertThat(ex.getErrorCode().getHttpStatus().value()).isEqualTo(502));
        verify(logger, times(1)).record(eq(USER_ID), eq(AiFeature.PRODUCT_RESEARCH), eq(false),
                eq("AI_INVALID_RESPONSE"), anyInt());
    }

    @Test
    void unexpectedException_isLoggedAndWrappedAs502() {
        when(client.post(any(), any(), any())).thenReturn("x");

        assertThatThrownBy(() -> gateway.call(USER_ID, AiEndpoint.CONTENT_GENERATE, "b", String.class,
                r -> { throw new IllegalArgumentException("bất ngờ"); }))
                .isInstanceOf(AiServiceException.class);
        verify(logger, times(1)).record(eq(USER_ID), eq(AiFeature.CONTENT_GENERATION), eq(false),
                eq("AI_SERVICE_ERROR"), anyInt());
    }

    @Test
    void loggerFailure_doesNotBreakSuccessfulResult() {
        when(client.post(any(), any(), any())).thenReturn("OK");
        doThrow(new RuntimeException("DB down")).when(logger)
                .record(anyLong(), any(), anyBoolean(), any(), anyInt());

        String result = gateway.call(USER_ID, AiEndpoint.COMPLIANCE_CHECK, "b", String.class);

        assertThat(result).isEqualTo("OK");
    }
}
