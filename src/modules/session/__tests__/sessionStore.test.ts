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
});
