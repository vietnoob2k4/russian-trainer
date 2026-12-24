"use client";

import { useEffect, useRef } from "react";
import { MashaHats } from "./masha-hats";

/** Where the text caret of `input` is on the screen. */
function caretPoint(input) {
  const box = input.getBoundingClientRect();
  const style = getComputedStyle(input);
  const pen = document.createElement("canvas").getContext("2d");
  pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const before = input.value.slice(0, input.selectionStart ?? undefined);
  const x =
    box.left +
    parseFloat(style.paddingLeft) +
    pen.measureText(before).width -
    input.scrollLeft;
  return {
    x: Math.min(box.right, Math.max(box.left, x)),
    y: box.top + box.height / 2,
  };
}

const clamp = (value) => Math.min(1, Math.max(-1, value));

/** Four fingers and the back of a hand that holds on to the field. */
function Grip() {
  return (
    <g className="masha-grip">
      <ellipse cx="152" cy="161" rx="18" ry="8" className="masha-hand" />
      {[139.5, 147.8, 156.2, 164.5].map((x, i) => (
        <rect
          key={x}
          x={x - 4.2}
          y="155"
          width="8.4"
          height={i === 0 || i === 3 ? 20 : 22}
          rx="4.2"
          className="masha-hand"
        />
      ))}
    </g>
  );
}

function Finger({ x, top }) {
  return (
    <rect
      x={x - 3.8}
      y={top}
      width="7.6"
      height={130 - top}
      rx="3.8"
      className="masha-hand"
    />
  );
}

/** A raised arm whose hand covers one eye. The fingers part for a peek. */
function CoverArm({ className }) {
  return (
    <g className={`masha-arm ${className}`}>
      <path
        d="M113 143L135 132Q162 160 180 206L140 224Q120 184 113 143Z"
        className="masha-sleeve"
      />
      <path d="M130 122Q141 118 141 108" className="masha-thumb-line" />
      <path d="M130 122Q141 118 141 108" className="masha-thumb" />
      <g className="masha-fingers-in">
        <Finger x={106.5} top={92} />
        <Finger x={113.5} top={87} />
      </g>
      <g className="masha-fingers-out">
        <Finger x={120.5} top={88} />
        <Finger x={127.5} top={94} />
      </g>
      <path
        d="M103.500 121C106 116.500 128 116.500 131 121C134 130 130 140 122 141C112 141 103 134 103.500 121Z"
        fill="url(#masha-skin-hand)"
      />
      <path
        d="M103.300 122C103 134 112 141 122 141C130 140 134 130 131.300 122"
        className="masha-hand-line"
      />
      <path d="M111 145L137 132" className="masha-cuff" />
    </g>
  );
}

function Eye({ x, className }) {
  const clip = `masha-eye-${x}`;
  // The lashes point away from the nose.
  const out = x < 103 ? -1 : 1;
  return (
    <g className={className}>
      <clipPath id={clip}>
        <ellipse cx={x} cy="107" rx="8.2" ry="8.8" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <ellipse cx={x} cy="107" rx="8.2" ry="8.8" fill="#fff" />
        <g className="masha-pupil">
          <circle cx={x} cy="107" r="5.6" fill="#6b3f28" />
          <circle cx={x} cy="107" r="3.5" fill="#22130e" />
          <circle cx={x + 1.8} cy="104.8" r="1.7" fill="#fff" />
        </g>
        <g className="masha-lid">
          <rect x={x - 10} y="88" width="20" height="28" fill="#f8d3b7" />
          <path d={`M${x - 10} 116h20`} className="masha-lash" />
        </g>
      </g>
      <path
        d={`M${x - 8.2} 105.500C${x - 7} 95.500 ${x + 7} 95.500 ${x + 8.2} 105.500M${x + out * 7.6} 102l${out * 4} -2.600M${x + out * 5.6} 99.400l${out * 3} -3.200`}
        className="masha-lash"
      />
    </g>
  );
}

/**
 * Masha behind the username field, holding on to it. Her clothes follow the
 * site theme. `mode` is what she does:
 *   idle   looks at the mouse pointer
 *   watch  follows the text caret of `field`
 *   hide   covers her eyes
 *   peek   covers them too, but looks between the fingers of her left hand
 */
export function LoginMasha({ mode, field }) {
  const root = useRef(null);
  const face = useRef(null);

  useEffect(() => {
    const look = (x, y) => {
      root.current?.style.setProperty("--look-x", x.toFixed(3));
      root.current?.style.setProperty("--look-y", y.toFixed(3));
    };
    const lookAt = (point, reach) => {
      const box = face.current.getBoundingClientRect();
      look(
        clamp((point.x - box.left - box.width / 2) / reach),
        clamp((point.y - box.top - box.height / 2) / 90),
      );
    };
    if (mode === "hide") {
      look(0, 0);
      return;
    }
    if (mode === "idle") {
      const onMove = (e) =>
        e.pointerType === "mouse" &&
        lookAt({ x: e.clientX, y: e.clientY }, 260);
      window.addEventListener("pointermove", onMove);
      return () => window.removeEventListener("pointermove", onMove);
    }
    const input = document.getElementById(field);
    if (!input) return;
    // Her eyes cross from side to side as the text crosses the field.
    const follow = () => lookAt(caretPoint(input), input.offsetWidth / 2);
    follow();
    input.addEventListener("input", follow);
    document.addEventListener("selectionchange", follow);
    window.addEventListener("resize", follow);
    return () => {
      input.removeEventListener("input", follow);
      document.removeEventListener("selectionchange", follow);
      window.removeEventListener("resize", follow);
    };
  }, [mode, field]);

  return (
    <div className="login-masha" data-mode={mode} ref={root} aria-hidden="true">
      <svg className="login-masha-body" viewBox="13 -4 180 170">
        <defs>
          <linearGradient id="masha-scarf" x1="0" y1="0" x2="1" y2="0.7">
            <stop offset="0" className="masha-scarf-light" />
            <stop offset="0.55" className="masha-scarf-mid" />
            <stop offset="1" className="masha-scarf-dark" />
          </linearGradient>
          <linearGradient id="masha-dress" x1="0" y1="0" x2="1" y2="0.3">
            <stop offset="0" className="masha-dress-light" />
            <stop offset="1" className="masha-dress-dark" />
          </linearGradient>
          <radialGradient id="masha-skin" cx="0.42" cy="0.38" r="0.7">
            <stop offset="0" stopColor="#fff0e2" />
            <stop offset="1" stopColor="#f6c9a9" />
          </radialGradient>
          <linearGradient id="masha-skin-hand" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe6d2" />
            <stop offset="1" stopColor="#f5c4a2" />
          </linearGradient>
          <clipPath id="masha-face">
            <circle cx="103" cy="104" r="34" />
          </clipPath>
        </defs>
        <g className="masha-rise">
          <g className="masha-breath">
            <g className="masha-head">
              <path
                d="M103 43C72 43 50 63 50 93C50 122 44 138 32 158L28 210H178L174 158C162 138 156 122 156 93C156 63 134 43 103 43Z"
                className="masha-scarf"
              />
              <circle
                ref={face}
                cx="103"
                cy="104"
                r="35"
                fill="url(#masha-skin)"
                className="masha-trim"
              />
              <g clipPath="url(#masha-face)">
                <path
                  d="M66 104C66 60 140 60 140 104C136 90 121 81 103 79C85 81 70 90 66 104Z"
                  fill="#5b3626"
                />
                <path d="M103 68V79" stroke="#8a5a41" strokeWidth="1.4" />
                <circle cx="79" cy="121" r="7.5" fill="#f58f86" opacity="0.5" />
                <circle
                  cx="127"
                  cy="121"
                  r="7.5"
                  fill="#f58f86"
                  opacity="0.5"
                />
              </g>
              <path
                d="M82 93Q88 89 94 91.500M112 91.500Q118 89 124 93"
                className="masha-brows"
              />
              <Eye x={90} className="masha-eye-right" />
              <Eye x={116} className="masha-eye-left" />
              <path
                d="M101.500 116.500Q103 118 104.500 116.500"
                fill="none"
                stroke="#d98f73"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M95.500 123.500Q103 131 110.500 123.500"
                className="masha-smile"
              />
              <ellipse cx="103" cy="126" rx="3" ry="3.4" className="masha-oh" />
              <MashaHats />
            </g>
            <path
              d="M24 172C46 145 80 147 103 163C126 147 160 145 182 172L190 214H16Z"
              fill="url(#masha-dress)"
              className="masha-trim"
            />
            <path
              d="M38 168C56 153 82 154 103 169C124 154 150 153 168 168"
              fill="none"
              className="masha-dots"
            />
            <path
              d="M101 148C88 138 78 141 80 151C82 158 94 156 101 150M105 148C118 138 128 141 126 151C124 158 112 156 105 150"
              className="masha-bow"
            />
            <circle cx="103" cy="149" r="5.6" className="masha-bow" />
            <g className="masha-head">
              <g transform="translate(206 0) scale(-1 1)">
                <CoverArm className="is-right" />
              </g>
              <CoverArm className="is-left" />
            </g>
          </g>
        </g>
      </svg>
      <svg className="login-masha-hands" viewBox="13 150 180 30">
        <Grip />
        <g transform="translate(206 0) scale(-1 1)">
          <Grip />
        </g>
      </svg>
    </div>
  );
}
