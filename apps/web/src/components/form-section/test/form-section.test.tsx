import { render, screen } from '@testing-library/react';

import FormSection from '../form-section';

describe('FormSection', () => {
  it('renders the title, description, children, divider, and custom class', () => {
    render(
      <FormSection title="Account details" description="Provide account information" className="custom-section">
        <input aria-label="Account name" />
      </FormSection>,
    );

    const section = screen.getByText('Account details').closest('section');
    expect(section).not.toBeNull();
    expect(section).toHaveClass('border-b', 'custom-section');
    expect(screen.getByText('Provide account information')).toBeInTheDocument();
    expect(screen.getByLabelText('Account name')).toBeInTheDocument();
  });

  it('omits the description when it is empty', () => {
    render(
      <FormSection title="Preferences" description="">
        <span>Preference fields</span>
      </FormSection>,
    );

    expect(screen.getByRole('heading', { name: 'Preferences' })).toBeInTheDocument();
    expect(screen.queryByText('Preference fields')).toBeInTheDocument();
    expect(document.querySelector('header p')).toBeNull();
  });

  it('omits the divider when this is the last section', () => {
    render(
      <FormSection title="Final section" showDivider={false}>
        <span>Final field</span>
      </FormSection>,
    );

    expect(screen.getByText('Final section').closest('section')).not.toHaveClass('border-b');
  });
});
