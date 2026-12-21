import { ComponentType } from 'react';
import { render, waitFor } from '@testing-library/react';
import { react2angular } from 'react2angular';
import './GoogleLogin';

// GoogleLogin.tsx registers itself with the AngularJS app when it is imported.
// There is no AngularJS app here, so take the component from that call.
jest.mock('angular', () => ({
  __esModule: true,
  default: { module: () => ({ component: jest.fn() }) },
}));
jest.mock('react2angular', () => ({
  react2angular: jest.fn((component) => component),
}));

const [GoogleLogin, , injectedNames] = (react2angular as jest.Mock).mock
  .calls[0] as [ComponentType<any>, string[], string[]];

describe('GoogleLogin component', () => {
  const setup = (data: { googleNonce: string; clientId: string }) => {
    const props = {
      $http: { get: jest.fn(() => Promise.resolve({ data })) },
      $document: [
        {
          createElement: jest.fn(() => ({})),
          body: { appendChild: jest.fn() },
        },
      ],
      envService: { read: jest.fn(() => 'https://api.example.com/rest/') },
      signInState: { current: jest.fn(() => 'state-123') },
    };
    return { props, ...render(<GoogleLogin {...props} />) };
  };

  it('is given the signInState service by AngularJS', () => {
    expect(injectedNames).toEqual([
      '$http',
      '$document',
      'envService',
      'signInState',
    ]);
  });

  it('sends the sign in state as clientState when it asks for the Google settings', async () => {
    const { props } = setup({ googleNonce: '', clientId: '' });

    await waitFor(() => {
      expect(props.$http.get).toHaveBeenCalledTimes(1);
    });

    expect(props.signInState.current).toHaveBeenCalledTimes(1);
    expect(props.$http.get).toHaveBeenCalledWith('auth/google/authorization', {
      params: { clientState: 'state-123' },
    });
  });

  it('shows the Google button once the settings arrive', async () => {
    const { props, container } = setup({
      googleNonce: 'nonce-1',
      clientId: 'client-1',
    });

    await waitFor(() => {
      expect(container.querySelector('#g_id_onload')).not.toBeNull();
    });

    const onload = container.querySelector('#g_id_onload');

    expect(onload?.getAttribute('data-nonce')).toBe('nonce-1');
    expect(onload?.getAttribute('data-client_id')).toBe('client-1');
    expect(onload?.getAttribute('data-login_uri')).toBe(
      'https://api.example.com/rest/auth/google/login',
    );

    expect(props.$document[0].body.appendChild).toHaveBeenCalledWith({
      src: 'https://accounts.google.com/gsi/client',
      type: 'text/javascript',
      async: true,
    });
  });

  it('shows nothing when Google sign in is not set up', async () => {
    const { props, container } = setup({ googleNonce: '', clientId: '' });

    await waitFor(() => {
      expect(props.$http.get).toHaveBeenCalledTimes(1);
    });

    expect(container.innerHTML).toBe('');
    expect(props.$document[0].body.appendChild).not.toHaveBeenCalled();
  });
});
