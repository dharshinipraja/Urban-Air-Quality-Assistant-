// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'jest-axe';
import ChatPanel from '../ChatPanel';
import { COPY } from '../i18n';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('air-quality chat panel', () => {
  it('posts a user question and displays a valid Worker response', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ reply: 'Use a well-fitted mask.' }));
    vi.stubGlobal('fetch', fetch);
    render(<ChatPanel language="en" />);
    fireEvent.change(screen.getByLabelText(COPY.en.chatPlaceholder), {
      target: { value: 'What mask should I wear?' },
    });
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));

    expect(await screen.findByText('Use a well-fitted mask.')).toBeTruthy();
    expect(fetch).toHaveBeenCalledWith('/api/chat', expect.objectContaining({ method: 'POST' }));
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({
      message: 'What mask should I wear?',
      language: 'en',
    });
  });

  it('answers locally when the Worker is offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    render(<ChatPanel language="en" />);
    fireEvent.change(screen.getByLabelText(COPY.en.chatPlaceholder), {
      target: { value: 'How should I use a mask?' },
    });
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));

    expect(await screen.findByText(/N95 or FFP2/)).toBeTruthy();
    await waitFor(() =>
      expect(
        (screen.getByRole('textbox', { name: COPY.en.chatPlaceholder }) as HTMLInputElement).value
      ).toBe('')
    );
  });

  it('uses local guidance for HTTP errors and malformed Worker responses', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('unavailable', { status: 503 }))
      .mockResolvedValueOnce(Response.json({ reply: 42 }));
    vi.stubGlobal('fetch', fetch);
    render(<ChatPanel language="en" />);
    const input = screen.getByLabelText(COPY.en.chatPlaceholder);
    fireEvent.change(input, { target: { value: 'How do I reduce indoor smoke?' } });
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));
    expect(await screen.findByText(/Avoid incense, candles, smoking/)).toBeTruthy();
    fireEvent.change(input, { target: { value: 'Please diagnose my symptoms' } });
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));
    expect(await screen.findByText(COPY.en.disclaimer)).toBeTruthy();
  });

  it('does not send blank messages and allows the panel to be minimized', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { container } = render(<ChatPanel language="en" />);
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));
    expect(fetch).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: COPY.en.minimizeChat }));
    expect(
      screen.getByRole('button', { name: COPY.en.expandChat }).getAttribute('aria-expanded')
    ).toBe('false');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('recovers its busy state after a chat request rejects', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetch);
    render(<ChatPanel language="en" />);
    fireEvent.change(screen.getByLabelText(COPY.en.chatPlaceholder), {
      target: { value: 'How can I improve indoor air?' },
    });
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: COPY.en.send }).hasAttribute('disabled')).toBe(
        false
      )
    );
  });

  it.each([
    ['How do I use a purifier?', /correctly sized purifier/],
    ['How can I reduce indoor smoke?', /Avoid incense, candles, smoking/],
    ['What does the forecast mean?', /model estimates, not readings/],
    ['How should I commute?', /combine trips or choose public transport/],
  ])('answers common offline questions: %s', async (question, answer) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    render(<ChatPanel language="en" />);
    fireEvent.change(screen.getByLabelText(COPY.en.chatPlaceholder), {
      target: { value: question },
    });
    fireEvent.click(screen.getByRole('button', { name: COPY.en.send }));

    expect(await screen.findByText(answer)).toBeTruthy();
  });

  it.each(['hi', 'ta'] as const)(
    'provides localized offline mask guidance in %s',
    async language => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
      render(<ChatPanel language={language} />);
      fireEvent.change(screen.getByLabelText(COPY[language].chatPlaceholder), {
        target: { value: 'mask' },
      });
      fireEvent.click(screen.getByRole('button', { name: COPY[language].send }));

      expect(await screen.findByText(new RegExp(language === 'hi' ? 'N95' : 'N95'))).toBeTruthy();
    }
  );
});
