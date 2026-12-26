package com.dropshipassistant.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.util.TimeZone;

@SpringBootApplication
public class BackendApplication {

	/** Múi giờ nghiệp vụ (Contract: Asia/Ho_Chi_Minh). Máy chủ deploy thường chạy UTC, lệch 7 giờ. */
	static final String TIME_ZONE = "Asia/Ho_Chi_Minh";

	public static void main(String[] args) {
		// Đặt trước khi Spring khởi động: LocalDate.now(), @CreationTimestamp và JDBC đều dùng múi giờ mặc định của JVM
		TimeZone.setDefault(TimeZone.getTimeZone(TIME_ZONE));
		SpringApplication.run(BackendApplication.class, args);
	}

}
