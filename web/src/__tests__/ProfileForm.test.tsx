// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ProfileForm } from '../ProfileForm';
import { COPY } from '../i18n';

afterEach(cleanup);

describe('household profile controls', () => {
  test('exposes named commute, cooking, and household controls', () => {
    render(<ProfileForm profile={{}} onChange={vi.fn()} onClear={vi.fn()} labels={COPY.en} />);

    expect(screen.getByRole('combobox', { name: COPY.en.commute })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: COPY.en.homeType })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: COPY.en.cooking })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: COPY.en.children })).toBeTruthy();
  });

  test('reports profile changes and clearing through their callbacks', () => {
    const onChange = vi.fn();
    const onClear = vi.fn();
    render(<ProfileForm profile={{}} onChange={onChange} onClear={onClear} labels={COPY.en} />);

    fireEvent.change(screen.getByRole('combobox', { name: COPY.en.commute }), {
      target: { value: 'car' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: COPY.en.cooking }), {
      target: { value: 'biomass' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: COPY.en.homeType }), {
      target: { value: 'house' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: COPY.en.children }));
    fireEvent.click(screen.getByRole('button', { name: COPY.en.clear }));

    expect(onChange).toHaveBeenNthCalledWith(1, 'commuteMode', 'car');
    expect(onChange).toHaveBeenNthCalledWith(2, 'cookingFuel', 'biomass');
    expect(onChange).toHaveBeenNthCalledWith(3, 'homeType', 'house');
    expect(onChange).toHaveBeenNthCalledWith(4, 'hasChildren', true);
    expect(onClear).toHaveBeenCalledOnce();
  });

  test('has no axe accessibility violations', async () => {
    const { container } = render(
      <ProfileForm profile={{}} onChange={vi.fn()} onClear={vi.fn()} labels={COPY.en} />
    );
    const { axe } = await import('jest-axe');
    const results = await axe(container);

    expect(results.violations).toEqual([]);
  });
});
