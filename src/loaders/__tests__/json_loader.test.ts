import { parseJSON, loadConfig } from '../json_loader.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('JSON Loader', () => {
  const testDataDir = path.join(__dirname, '..', '..', '..', 'data');

  describe('parseJSON', () => {
    it('应该正确解析 JSON 配置文件', async () => {
      const filePath = path.join(testDataDir, 'sample_config.json');
      const data = await parseJSON(filePath);

      expect(data).toHaveProperty('time_windows');
      expect(data).toHaveProperty('thresholds');
      expect(data).toHaveProperty('rules_enabled');
    });

    it('应该正确解析 time_windows 配置', async () => {
      const filePath = path.join(testDataDir, 'sample_config.json');
      const data = await parseJSON<{ time_windows: { specimen_after_transfusion_min: number } }>(filePath);

      expect(data.time_windows.specimen_after_transfusion_min).toBe(30);
    });

    it('应该对不存在的文件抛出错误', async () => {
      await expect(parseJSON('/nonexistent/path.json')).rejects.toThrow('文件不存在');
    });

    it('应该对无效 JSON 抛出错误', async () => {
      const invalidPath = path.join(testDataDir, 'invalid.json');
      await expect(parseJSON(invalidPath)).rejects.toThrow();
    });
  });

  describe('loadConfig', () => {
    it('应该正确加载配置文件并返回 ConfigData', async () => {
      const filePath = path.join(testDataDir, 'sample_config.json');
      const config = await loadConfig(filePath);

      expect(config.time_windows?.specimen_after_transfusion_min).toBe(30);
      expect(config.thresholds?.hemoglobin_low).toBe(70);
      expect(config.rules_enabled?.rule1_specimen_before_transfusion).toBe(true);
    });
  });
});
