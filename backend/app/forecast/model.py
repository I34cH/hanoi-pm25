import numpy as np
import pandas as pd
from sklearn.linear_model import RidgeCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from app.forecast.features import DAY


def log_pm(values):
    return np.log(np.maximum(values, 1.0))


def train(X: pd.DataFrame, daily: pd.Series, horizon: int, before: pd.Timestamp):
    """Học từ những ngày phát hành mà ngày đích đã có số đo và nằm trước `before`."""
    targets = X.index + (horizon - 1) * DAY
    y = daily.reindex(targets).to_numpy()
    known = (targets < before) & ~np.isnan(y)
    model = make_pipeline(StandardScaler(), RidgeCV(alphas=np.logspace(-2, 3, 12)))
    return model.fit(X[known], log_pm(y[known]))


def predict(model, X: pd.DataFrame) -> np.ndarray:
    return np.exp(model.predict(X))
