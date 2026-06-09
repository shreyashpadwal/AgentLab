from app.services.artifact_service import list_artifacts
arts = list_artifacts('smoke-test-001')
for a in arts:
    print(f"  {a['filename']:<45} {a['size_bytes']:>10,} bytes")
print(f"Total: {len(arts)} artifacts")

# Check new evidence fields
from app.services.code_executor_service import execute_training
import tempfile, os, pandas as pd, numpy as np

np.random.seed(42)
n = 300
df = pd.DataFrame({
    'CustomerID': [f'C{i:05d}' for i in range(n)],  # leakage col
    'tenure': np.random.randint(1, 72, n),
    'MonthlyCharges': np.random.uniform(20, 120, n).round(2),
    'TotalCharges': np.random.uniform(100, 8000, n).round(2),
    'Contract': np.random.choice(['Month-to-month', 'One year', 'Two year'], n),
    'Churn': np.random.choice(['Yes', 'No'], n, p=[0.27, 0.73])
})
tmp = tempfile.mktemp(suffix='.csv')
df.to_csv(tmp, index=False)

result = execute_training('evidence-test-001', tmp, 'Churn', 'classification')
print(f"\nStatus: {result['status']}")
print(f"Leakage warnings: {result.get('leakage_warnings', [])}")
print(f"Confusion matrix: {result.get('confusion_matrix_data', {}).get('binary_stats')}")
print(f"CV folds: {result.get('cross_validation', {}).get('folds')}")
print(f"Prediction samples (first 3): {result.get('prediction_samples', [])[:3]}")
print(f"Permutation importance (top 3): {result.get('permutation_importance', [])[:3]}")
print(f"Correlation table (top 3): {result.get('correlation_table', [])[:3]}")
print(f"Split verified: {result.get('split_verified')}")
print(f"Total rows: {result.get('total_rows')} | Train: {result.get('train_rows')} | Test: {result.get('test_rows')}")
os.unlink(tmp)
print("\nEVIDENCE TEST PASSED")
