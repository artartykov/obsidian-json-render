import { chartColors, isColor, type Point } from '../chart-layout';
import type { Preview } from '../preview';
import { chartColorValues } from '../styles/preview-theme';
import { sparklineHeight, sparklineLayout } from '../sparkline-layout';
import type { Sparkline } from './sparkline';

const Dot = ({
  point,
  r,
  width,
  color,
}: {
  point: Point;
  r: number;
  width: number;
  color: string;
}) => (
  <div
    style={{
      position: 'absolute',
      left: `${(point.x / width) * 100}%`,
      marginLeft: -r,
      top: point.y - r,
      width: 2 * r,
      height: 2 * r,
      borderRadius: r,
      backgroundColor: color,
    }}
  />
);

export const SparklineSatori: Preview<typeof Sparkline.definition> = (
  props,
  _children,
  { width },
) => {
  const height = sparklineHeight(props.height);
  const layout = sparklineLayout(props.data, width, height);
  const color = chartColorValues[isColor(props.color) ? props.color : chartColors[0]];
  return (
    <div style={{ height, position: 'relative' }} tw="flex w-full">
      {layout && (
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          style={{ position: 'absolute', left: 0, top: 0 }}
        >
          {layout.areas.map((area, i) => (
            <path key={`a${i}`} d={area} fill={color} fillOpacity={0.15} />
          ))}
          {layout.lines.map((line, i) => (
            <path
              key={`l${i}`}
              d={line}
              fill="none"
              stroke={color}
              strokeWidth={1.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </svg>
      )}
      {layout?.dots.map((dot, i) => (
        <Dot key={i} point={dot} r={1.5} width={width} color={color} />
      ))}
      {layout && <Dot point={layout.last} r={2.5} width={width} color={color} />}
    </div>
  );
};
