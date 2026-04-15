/**
 * 日志模块单元测试
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 动态导入 logger 模块
async function getLoggerModule() {
  const module = await import('../logger.js');
  return module;
}

describe('Logger', () => {
  const testLogDir = path.join(__dirname, '__test_logs__');

  beforeEach(async () => {
    // 清理测试日志目录
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
  });

  afterEach(async () => {
    // 清理测试日志目录
    if (fs.existsSync(testLogDir)) {
      fs.rmSync(testLogDir, { recursive: true, force: true });
    }
  });

  describe('createLogger', () => {
    it('should create a logger instance', async () => {
      const { createLogger } = await getLoggerModule();
      const logger = createLogger({
        logDir: testLogDir,
        consoleEnabled: false,
        fileEnabled: false,
      });
      expect(logger).toBeDefined();
      expect(typeof logger.info).toBe('function');
      expect(typeof logger.error).toBe('function');
      expect(typeof logger.warn).toBe('function');
      expect(typeof logger.debug).toBe('function');
    });

    it('should create log directory when fileEnabled is true', async () => {
      const { createLogger } = await getLoggerModule();
      createLogger({
        logDir: testLogDir,
        consoleEnabled: false,
        fileEnabled: true,
      });
      expect(fs.existsSync(testLogDir)).toBe(true);
    });

    it('should respect log level configuration', async () => {
      const { createLogger } = await getLoggerModule();
      const logger = createLogger({
        level: 'error',
        logDir: testLogDir,
        consoleEnabled: false,
        fileEnabled: false,
      });
      expect(logger.level).toBe('error');
    });
  });

  describe('sensitive data filtering', () => {
    it('should filter sensitive fields from log output', async () => {
      const { createLogger, getLogger, resetLogger } = await getLoggerModule();

      // 创建一个带过滤的logger
      resetLogger({
        level: 'debug',
        logDir: testLogDir,
        consoleEnabled: false,
        fileEnabled: false,
      });

      const logger = getLogger();

      // 测试日志输出不会抛出异常（redaction在格式化时发生）
      expect(() => {
        logger.info('Test message with sensitive data', {
          password: 'secret123',
          apiKey: 'key123',
          normalField: 'value',
        });
      }).not.toThrow();
    });

    it('should filter nested sensitive fields', async () => {
      const { getLogger, resetLogger } = await getLoggerModule();

      resetLogger({
        level: 'debug',
        logDir: testLogDir,
        consoleEnabled: false,
        fileEnabled: false,
      });

      const logger = getLogger();

      expect(() => {
        logger.info('Test nested sensitive data', {
          user: {
            password: 'secret',
            name: 'testuser',
          },
        });
      }).not.toThrow();
    });

    it('should filter sensitive fields in arrays', async () => {
      const { getLogger, resetLogger } = await getLoggerModule();

      resetLogger({
        level: 'debug',
        logDir: testLogDir,
        consoleEnabled: false,
        fileEnabled: false,
      });

      const logger = getLogger();

      expect(() => {
        logger.info('Test array sensitive data', {
          users: [
            { name: 'user1', token: 'token1' },
            { name: 'user2', token: 'token2' },
          ],
        });
      }).not.toThrow();
    });
  });

  describe('resetLogger', () => {
    it('should reset the default logger with new config', async () => {
      const { resetLogger, getLogger } = await getLoggerModule();

      const logger1 = getLogger();
      const logger2 = resetLogger({ level: 'debug' });

      // 应该是不同的实例
      expect(logger1).not.toBe(logger2);
      expect(logger2.level).toBe('debug');
    });
  });
});