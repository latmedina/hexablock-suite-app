import type { screen } from '@testing-library/react-native';

type HostElement = ReturnType<typeof screen.getByTestId>;

/**
 * Reads the text of a react-native-svg <Text>. In Jest it renders as RNSVGText with
 * RNSVGTSpan children that carry the text in `content`, so getByText cannot find it.
 */
export const svgLabel = (element: HostElement): string =>
  element.children
    .map(child => (typeof child === 'string' ? child : String((child.props as { content?: unknown }).content ?? '')))
    .join('');
