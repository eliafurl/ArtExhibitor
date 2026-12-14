import { act, renderHook } from "@testing-library/react";
import { useMediaQuery } from "./useMediaQuery";

// A controllable stand-in for window.matchMedia.
const mockMatchMedia = (initial) => {
  const lists = [];
  window.matchMedia = jest.fn((query) => {
    const listeners = new Set();
    const list = {
      media: query,
      matches: initial,
      addEventListener: (_type, fn) => listeners.add(fn),
      removeEventListener: (_type, fn) => listeners.delete(fn),
      set(value) {
        list.matches = value;
        listeners.forEach((fn) => fn());
      },
      listeners,
    };
    lists.push(list);
    return list;
  });
  return lists;
};

describe("useMediaQuery", () => {
  const original = window.matchMedia;
  afterEach(() => {
    window.matchMedia = original;
  });

  test("reports whether the query matches", () => {
    mockMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery("(max-width: 639px)"));
    expect(result.current).toBe(true);
  });

  test("follows changes, e.g. when the phone is rotated", () => {
    const lists = mockMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery("(max-width: 639px)"));
    expect(result.current).toBe(false);

    act(() => lists[lists.length - 1].set(true));
    expect(result.current).toBe(true);
  });

  test("stops listening when unmounted", () => {
    const lists = mockMatchMedia(false);
    const { unmount } = renderHook(() => useMediaQuery("(max-width: 639px)"));
    unmount();
    expect(lists[lists.length - 1].listeners.size).toBe(0);
  });

  test("is false where matchMedia isn't available", () => {
    window.matchMedia = undefined;
    const { result } = renderHook(() => useMediaQuery("(max-width: 639px)"));
    expect(result.current).toBe(false);
  });
});
