package com.campuspulse;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;

/**
 * ddl-auto=update adds new columns but never relaxes existing ones. Databases created before
 * staff-request notifications existed have admin_notifications.issue_id as NOT NULL; allow NULL.
 */
@Component
public class SchemaUpgrade implements ApplicationRunner {
  private final DataSource dataSource;

  public SchemaUpgrade(DataSource dataSource) { this.dataSource = dataSource; }

  @Override
  public void run(ApplicationArguments args) throws Exception {
    try (Connection c = dataSource.getConnection(); Statement s = c.createStatement()) {
      s.execute("ALTER TABLE admin_notifications ALTER COLUMN issue_id DROP NOT NULL");
    }
  }
}
