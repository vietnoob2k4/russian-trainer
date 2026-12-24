const SOUND = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

const cameraOf = (facing, isGroup) => {
  const width = isGroup ? 640 : 1280;
  return {
    facingMode: facing,
    width: { ideal: width },
    height: { ideal: (width * 9) / 16 },
  };
};

/**
 * The microphone, and with `video` the camera, asked for in one question.
 * Without a camera the call goes on; without a microphone there is none.
 */
export async function openDevices({ video, isGroup }) {
  const { mediaDevices } = navigator;
  const both =
    video &&
    (await mediaDevices
      .getUserMedia({ audio: SOUND, video: cameraOf("user", isGroup) })
      .catch(() => null));
  const stream = both || (await mediaDevices.getUserMedia({ audio: SOUND }));
  return {
    microphone: stream.getAudioTracks()[0],
    camera: stream.getVideoTracks()[0] || null,
    screen: null,
  };
}

/** `facing` is "user" or "environment", for phones with two cameras. */
export async function openCamera(facing, isGroup) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: cameraOf(facing, isGroup),
  });
  return stream.getVideoTracks()[0];
}

export const canShareScreen = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;

/** Null when the person closed the browser's question without choosing. */
export async function openScreen() {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: { ideal: 15 } },
    });
    const [track] = stream.getVideoTracks();
    track.contentHint = "detail";
    return track;
  } catch (error) {
    if (error.name === "NotAllowedError") return null;
    throw error;
  }
}

/** Whether there is a second camera to change to. */
export async function hasTwoCameras() {
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices.filter((device) => device.kind === "videoinput").length > 1;
}
