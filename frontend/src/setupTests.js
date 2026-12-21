// Runs before every test file (see vite.config.js). jest-dom adds DOM matchers such as
// expect(element).toHaveTextContent(...); they work with Vitest too.
import '@testing-library/jest-dom';

// Testing Library's waitFor and findBy* move fake timers forward only when they find a
// global `jest`; without it they wait forever under vi.useFakeTimers(). Give them one.
globalThis.jest = { advanceTimersByTime: (ms) => vi.advanceTimersByTime(ms) };

// Mock for matchMedia
Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(), // Deprecated
      removeListener: vi.fn(), // Deprecated
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
// jsdom doesn't play media: play() resolves at once and pause() does nothing.
// Tests fire the video events (playing, ended, error) themselves.
Object.defineProperty(window.HTMLMediaElement.prototype, "play", {
  configurable: true,
  writable: true,
  value: function play() {
    return Promise.resolve();
  },
});
Object.defineProperty(window.HTMLMediaElement.prototype, "pause", {
  configurable: true,
  writable: true,
  value: function pause() {},
});
