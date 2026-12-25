import { useCallback, useState } from "react";

export function useToggle(initialValue = false) {
  const [isOn, setIsOn] = useState(initialValue);

  const toggle = useCallback(
    () => setIsOn((currentValue) => !currentValue),
    [],
  );
  const turnOn = useCallback(() => setIsOn(true), []);
  const turnOff = useCallback(() => setIsOn(false), []);

  return { isOn, toggle, turnOn, turnOff };
}
