let ready = true;

/** Whether the service can currently take traffic; reported by `/ready`. */
export function isReady(): boolean {
  return ready;
}

export function setReady(value: boolean): void {
  ready = value;
}
