export interface ParamOption {
  value: string;
  label: string;
  description?: string;
}

export interface ParamConfig {
  key: string;
  label: string;
  type: 'select' | 'toggle' | 'number';
  description: string;
  options?: ParamOption[];
  default: string | number | boolean;
  min?: number;
  max?: number;
  step?: number;
}

export const PARAMS: ParamConfig[] = [
  {
    key: 'optimizer_type',
    label: 'Optimizer',
    type: 'select',
    description: 'Gradient optimization algorithm for Gaussian parameters',
    options: [
      { value: 'default', label: 'Adam', description: 'Standard Adam optimizer' },
      { value: 'sparse_adam', label: 'Sparse Adam', description: 'Faster on large scenes' },
      { value: 'lion', label: 'Lion', description: 'EvoLved Sign Momentum - very memory efficient' },
      { value: 'approx_sln', label: 'ApproxSLN', description: 'Hessian-approximate' },
    ],
    default: 'default',
  },
  {
    key: 'densification_strategy',
    label: 'Densification',
    type: 'select',
    description: 'Adaptive densification based on gradient thresholds',
    options: [
      { value: 'default', label: 'Default', description: 'Adaptive densification based on gradient thresholds' },
      { value: 'mcmc', label: 'MCMC', description: 'Markov Chain Monte Carlo densification' },
      { value: 'argp', label: 'ARGP', description: 'Adaptive rasterization-guided pruning' },
    ],
    default: 'default',
  },
  {
    key: 'cauchy_activation',
    label: 'Cauchy activation',
    type: 'toggle',
    description: 'Learnable Cauchy color mapping for improved color accuracy',
    default: false,
  },
  {
    key: 'cauchy_loss',
    label: 'Cauchy loss',
    type: 'toggle',
    description: 'Robust loss function, less sensitive to outliers and occluders',
    default: false,
  },
  {
    key: 'entropy_reg',
    label: 'Entropy regularization',
    type: 'toggle',
    description: 'Penalize high opacity uncertainty to reduce floaters',
    default: false,
  },
  {
    key: 'iterations',
    label: 'Iterations',
    type: 'number',
    description: 'Total number of training iterations',
    default: 30000,
    min: 1000,
    max: 100000,
    step: 1000,
  },
  {
    key: 'sh_degree',
    label: 'SH degree',
    type: 'select',
    description: 'Spherical harmonics degree for view-dependent appearance',
    options: [
      { value: '0', label: '0' },
      { value: '1', label: '1' },
      { value: '2', label: '2' },
      { value: '3', label: '3' },
    ],
    default: '3',
  },
  {
    key: 'white_background',
    label: 'White background',
    type: 'toggle',
    description: 'White background instead of black',
    default: false,
  },
];
