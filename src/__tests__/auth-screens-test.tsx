import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ForgotPasswordScreen } from '@/features/auth/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/features/auth/ResetPasswordScreen';
import { SignInScreen, type SignInMode } from '@/features/auth/SignInScreen';
import { ProfileScreen } from '@/features/profile/ProfileScreen';

const metrics = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = (ui: ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

function baseSignInProps(overrides: Partial<Parameters<typeof SignInScreen>[0]> = {}) {
  return {
    mode: 'sign-in' as SignInMode,
    onModeChange: jest.fn(),
    displayName: '',
    onDisplayNameChange: jest.fn(),
    email: '',
    onEmailChange: jest.fn(),
    password: '',
    onPasswordChange: jest.fn(),
    onSubmit: jest.fn(),
    submitting: false,
    onGooglePress: jest.fn(),
    googleSubmitting: false,
    onForgotPassword: jest.fn(),
    errorMessage: null,
    confirmationPendingEmail: null,
    onResendConfirmation: jest.fn(),
    resendingConfirmation: false,
    onDismissConfirmationPending: jest.fn(),
    resendSuccessMessage: null,
    ...overrides,
  };
}

describe('SignInScreen', () => {
  it('shows sign-in fields and the forgot-password link, but no display name field', async () => {
    await renderScreen(<SignInScreen {...baseSignInProps()} />);
    expect(screen.getByTestId('sign-in-email')).toBeTruthy();
    expect(screen.getByTestId('sign-in-password')).toBeTruthy();
    expect(screen.getByTestId('sign-in-forgot-password')).toBeTruthy();
    expect(screen.queryByTestId('sign-in-display-name')).toBeNull();
    expect(screen.getByTestId('sign-in-submit')).toBeTruthy();
  });

  it('shows the display name field and hides forgot-password in create-account mode', async () => {
    await renderScreen(<SignInScreen {...baseSignInProps({ mode: 'create-account' })} />);
    expect(screen.getByTestId('sign-in-display-name')).toBeTruthy();
    expect(screen.queryByTestId('sign-in-forgot-password')).toBeNull();
    expect(screen.getByTestId('sign-in-submit')).toBeTruthy();
  });

  it('calls onSubmit and onGooglePress', async () => {
    const onSubmit = jest.fn();
    const onGooglePress = jest.fn();
    await renderScreen(<SignInScreen {...baseSignInProps({ onSubmit, onGooglePress })} />);
    await fireEvent.press(screen.getByTestId('sign-in-submit'));
    await fireEvent.press(screen.getByTestId('sign-in-google'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onGooglePress).toHaveBeenCalledTimes(1);
  });

  it('does not submit while already submitting', async () => {
    const onSubmit = jest.fn();
    await renderScreen(<SignInScreen {...baseSignInProps({ onSubmit, submitting: true })} />);
    await fireEvent.press(screen.getByTestId('sign-in-submit'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows an error message when present', async () => {
    await renderScreen(<SignInScreen {...baseSignInProps({ errorMessage: 'Invalid login credentials' })} />);
    expect(screen.getByTestId('sign-in-error')).toBeTruthy();
    expect(screen.getByText('Invalid login credentials')).toBeTruthy();
  });

  it('shows the check-your-email state instead of the form when confirmation is pending', async () => {
    await renderScreen(<SignInScreen {...baseSignInProps({ confirmationPendingEmail: 'a@b.com' })} />);
    expect(screen.getByText(/We sent a confirmation link to a@b.com/)).toBeTruthy();
    expect(screen.getByTestId('sign-in-resend-confirmation')).toBeTruthy();
    expect(screen.queryByTestId('sign-in-email')).toBeNull();
    expect(screen.queryByTestId('sign-in-submit')).toBeNull();
  });

  it('calls onResendConfirmation and onDismissConfirmationPending', async () => {
    const onResendConfirmation = jest.fn();
    const onDismissConfirmationPending = jest.fn();
    await renderScreen(
      <SignInScreen {...baseSignInProps({ confirmationPendingEmail: 'a@b.com', onResendConfirmation, onDismissConfirmationPending })} />,
    );
    await fireEvent.press(screen.getByTestId('sign-in-resend-confirmation'));
    await fireEvent.press(screen.getByTestId('sign-in-confirmation-back'));
    expect(onResendConfirmation).toHaveBeenCalledTimes(1);
    expect(onDismissConfirmationPending).toHaveBeenCalledTimes(1);
  });

  it('shows a success message after a successful resend', async () => {
    await renderScreen(
      <SignInScreen {...baseSignInProps({ confirmationPendingEmail: 'a@b.com', resendSuccessMessage: 'Confirmation email sent.' })} />,
    );
    expect(screen.getByTestId('sign-in-resend-success')).toBeTruthy();
    expect(screen.getByText('Confirmation email sent.')).toBeTruthy();
  });

  it('shows an error message in the confirmation-pending state after a failed resend', async () => {
    await renderScreen(
      <SignInScreen {...baseSignInProps({ confirmationPendingEmail: 'a@b.com', errorMessage: 'Something went wrong.' })} />,
    );
    expect(screen.getByTestId('sign-in-error')).toBeTruthy();
    expect(screen.getByText('Something went wrong.')).toBeTruthy();
  });
});

describe('ForgotPasswordScreen', () => {
  it('renders the email field and calls onSubmit', async () => {
    const onSubmit = jest.fn();
    await renderScreen(
      <ForgotPasswordScreen
        email=""
        onEmailChange={jest.fn()}
        onSubmit={onSubmit}
        submitting={false}
        errorMessage={null}
        successMessage={null}
        onBackToSignIn={jest.fn()}
      />,
    );
    await fireEvent.press(screen.getByTestId('forgot-password-submit'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows success and error messages when present', async () => {
    await renderScreen(
      <ForgotPasswordScreen
        email="a@b.com"
        onEmailChange={jest.fn()}
        onSubmit={jest.fn()}
        submitting={false}
        errorMessage="Something went wrong"
        successMessage="Check your email for a reset code."
        onBackToSignIn={jest.fn()}
      />,
    );
    expect(screen.getByTestId('forgot-password-error')).toBeTruthy();
    expect(screen.getByTestId('forgot-password-success')).toBeTruthy();
  });
});

describe('ResetPasswordScreen', () => {
  it('renders the code/password fields and calls onSubmit', async () => {
    const onSubmit = jest.fn();
    await renderScreen(
      <ResetPasswordScreen
        email="a@b.com"
        code=""
        onCodeChange={jest.fn()}
        newPassword=""
        onNewPasswordChange={jest.fn()}
        onSubmit={onSubmit}
        submitting={false}
        errorMessage={null}
      />,
    );
    expect(screen.getByTestId('reset-password-code')).toBeTruthy();
    expect(screen.getByTestId('reset-password-new-password')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('reset-password-submit'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('ProfileScreen', () => {
  it('signs out when Sign out is pressed', async () => {
    const onSignOut = jest.fn();
    await renderScreen(<ProfileScreen onSignOut={onSignOut} signingOut={false} errorMessage={null} />);
    expect(screen.queryByTestId('profile-sign-out-error')).toBeNull();
    await fireEvent.press(screen.getByTestId('profile-sign-out'));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('ignores repeat presses while signing out', async () => {
    const onSignOut = jest.fn();
    await renderScreen(<ProfileScreen onSignOut={onSignOut} signingOut errorMessage={null} />);
    await fireEvent.press(screen.getByTestId('profile-sign-out'));
    expect(onSignOut).not.toHaveBeenCalled();
    expect(screen.getByTestId('profile-sign-out').props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  });

  it('shows the error when sign-out fails', async () => {
    await renderScreen(<ProfileScreen onSignOut={jest.fn()} signingOut={false} errorMessage="Couldn't sign out. Please try again." />);
    expect(screen.getByTestId('profile-sign-out-error')).toBeTruthy();
    expect(screen.getByText("Couldn't sign out. Please try again.")).toBeTruthy();
  });
});
