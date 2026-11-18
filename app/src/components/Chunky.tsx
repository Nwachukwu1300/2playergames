import { ReactNode } from 'react';
import { Pressable, StyleProp, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { colors, motion, shape } from '../theme/tokens';

type Props = {
  children: ReactNode;
  fill: string;
  /** Colour of the drop underneath. The moodboard uses ink for outlined pieces. */
  lipColor?: string;
  radius: number;
  lip?: number;
  gloss?: boolean;
  outline?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  /** Draws the pressed look without a touch. Only for the showcase. */
  forcePressed?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'radio';
  accessibilityState?: { selected?: boolean; checked?: boolean };
};

/**
 * The shared "candy" surface: ink outline, solid lip underneath, white gloss on top.
 * The lip is a sibling View, not a shadow, so it stays crisp on Android too.
 * Pressing sinks the face into its lip and squashes it, with a light haptic tick.
 */
export function Chunky({
  children,
  fill,
  lipColor = colors.ink,
  radius,
  lip = shape.lip,
  gloss = true,
  outline = true,
  onPress,
  disabled = false,
  forcePressed = false,
  style,
  contentStyle,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityState,
}: Props) {
  const reduceMotion = useReducedMotion();
  const sink = Math.min(motion.pressSink, lip);
  const pressed = useSharedValue(forcePressed ? 1 : 0);

  const setPressed = (on: boolean) => {
    const to = on ? 1 : 0;
    // Reduce Motion: snap instead of bouncing.
    pressed.value = reduceMotion ? to : withSpring(to, motion.spring);
  };

  const faceStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: pressed.value * sink },
      { scaleY: 1 - pressed.value * (1 - motion.pressSquash) },
    ],
  }));

  const border = outline ? shape.outline : 0;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      onPressIn={() => {
        setPressed(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      }}
      onPressOut={() => !forcePressed && setPressed(false)}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, disabled }}
      style={[{ paddingBottom: lip, opacity: disabled ? 0.5 : 1 }, style]}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: lip,
          bottom: 0,
          borderRadius: radius,
          backgroundColor: lipColor,
        }}
      />
      <Animated.View
        style={[
          {
            backgroundColor: fill,
            borderRadius: radius,
            borderWidth: border,
            borderColor: colors.ink,
            overflow: 'hidden',
          },
          faceStyle,
        ]}
      >
        {gloss && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              height: shape.gloss,
              backgroundColor: `rgba(255,255,255,${shape.glossOpacity})`,
            }}
          />
        )}
        <View style={contentStyle}>{children}</View>
      </Animated.View>
    </Pressable>
  );
}
