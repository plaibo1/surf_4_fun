import jamalik from '@/components/download/jamalik.avatar.json'

type Vector = [number, number, number]

// Model the fins and headphones in head coordinates so avatar-web handles
// perspective and occlusion as Jamalik turns towards the pointer.
function oval(color: string, position: Vector, [width, height, depth]: Vector, roll = 0) {
  return {
    color, position, rotation: [0, 0, roll],
    surface: { type: 'sphere', width, height, depth, roundness: 1 },
  }
}

function side(s: -1 | 1) {
  return [
    oval('#e3ecff', [s * 109, 57, -8], [76, 30, 43], -s * 25),
    oval('#1d327d', [s * 99, 5, 14], [37, 79, 69], -s * 10),
    oval('#235fff', [s * 110, 5, 17], [32, 73, 61], -s * 10),
    oval('#92dbff', [s * 120, 5, 19], [21, 54, 46], -s * 10),
    oval('#273df0', [s * 124, 5, 20], [18, 45, 37], -s * 10),
  ]
}

export const surferCharacter = {
  ...jamalik,
  body: {
    ...jamalik.body,
    nodes: [
      ...jamalik.body.nodes,
      { ...oval('#4573fe', [0, 0, -89], [231, 252, 9]), followsHead: false },
      ...side(-1), ...side(1),
    ],
  },
  face: {
    ...jamalik.face,
    eyes: { width: .84, height: .73, gap: 1.18, shiftY: -.075 },
    mouth: { ...jamalik.face.mouth, width: 35, height: 7, y: 19 },
  },
  style: { outline: { ...jamalik.style.outline, enabled: false } },
}
