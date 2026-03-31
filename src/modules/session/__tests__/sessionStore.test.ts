import { useSessionStore } from '../sessionStore';

describe('sessionStore', () => {
  beforeEach(() => {
    useSessionStore.getState().actions.resetSession();
  });

  it('starts a session and moves to layout selection', () => {
    useSessionStore.getState().actions.startSession();

    const state = useSessionStore.getState();
    expect(state.sessionId).toBeTruthy();
    expect(state.state).toBe('LAYOUT_SELECT');
  });

  it('always starts a fresh session even from stale state', () => {
    useSessionStore.setState((state) => ({
      ...state,
      sessionId: 'stale-session',
      state: 'SHARING',
      capturedPhotos: ['file://old.jpg'],
      selectedPhotoIndices: [0],
      customMessage: 'old',
    }));

    useSessionStore.getState().actions.startSession();
    const state = useSessionStore.getState();

    expect(state.state).toBe('LAYOUT_SELECT');
    expect(state.sessionId).not.toBe('stale-session');
    expect(state.capturedPhotos).toEqual([]);
    expect(state.selectedPhotoIndices).toEqual([]);
    expect(state.customMessage).toBe('');
  });

  it('updates required selections when layout changes', () => {
    useSessionStore.getState().actions.setLayout('duo');

    const state = useSessionStore.getState();
    expect(state.selectedLayout).toBe('duo');
    expect(state.requiredSelections).toBe(2);
  });

  it('adds captured photos and can replace the latest one', () => {
    const actions = useSessionStore.getState().actions;

    actions.addCapturedPhoto('file://first.jpg');
    actions.addCapturedPhoto('file://second.jpg');
    actions.replaceLastCapturedPhoto('file://second-retake.jpg');

    const state = useSessionStore.getState();
    expect(state.capturedPhotos).toEqual(['file://first.jpg', 'file://second-retake.jpg']);
  });

  it('resets to default values', () => {
    const actions = useSessionStore.getState().actions;

    actions.startSession();
    actions.setLayout('classic');
    actions.setQuantity(3);
    actions.addCapturedPhoto('file://sample.jpg');
    actions.setCustomMessage('hello');
    actions.resetSession();

    const state = useSessionStore.getState();
    expect(state.state).toBe('IDLE');
    expect(state.sessionId).toBeNull();
    expect(state.capturedPhotos).toHaveLength(0);
    expect(state.quantity).toBe(1);
    expect(state.customMessage).toBe('');
  });

  it('blocks invalid print-state transitions', () => {
    const actions = useSessionStore.getState().actions;

    actions.transitionTo('PRINTING');
    expect(useSessionStore.getState().state).toBe('IDLE');
  });

  it('allows print-state transitions in the expected order', () => {
    const actions = useSessionStore.getState().actions;
    useSessionStore.setState((state) => ({ ...state, state: 'STRIP_REVIEW' }));

    actions.transitionTo('PRINTING');
    expect(useSessionStore.getState().state).toBe('PRINTING');

    actions.transitionTo('ERROR_PRINT');
    expect(useSessionStore.getState().state).toBe('ERROR_PRINT');

    actions.transitionTo('PRINTING');
    expect(useSessionStore.getState().state).toBe('PRINTING');

    actions.transitionTo('SHARING');
    expect(useSessionStore.getState().state).toBe('SHARING');
  });
});
