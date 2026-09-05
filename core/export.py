import os
import pandas as pd
from typing import List, Dict, Any
from .extractor import COLUMNS


def export_to_csv(results: List[Dict[str, Any]], output_path: str) -> str:
    """
    Exports extracted results to CSV using utf-8-sig encoding.
    """
    if not results:
        df = pd.DataFrame(columns=["PDF_Page", "ផ្នែក"] + COLUMNS)
    else:
        df = pd.DataFrame(results)
        columns_order = ["PDF_Page", "ផ្នែក"] + COLUMNS
        # Reorder if columns exist
        available_cols = [c for c in columns_order if c in df.columns]
        df = df[available_cols]

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    df.to_csv(output_path, index=False, encoding="utf-8-sig")
    return output_path


def export_to_excel(results: List[Dict[str, Any]], output_path: str) -> str:
    """
    Exports extracted results to an Excel workbook with two sheets:
    - វិទ្យាសាស្រ្ត (Science)
    - វិទ្យាសាស្រ្តសង្គម (Social Science)
    """
    columns_order = ["PDF_Page", "ផ្នែក"] + COLUMNS
    if not results:
        df = pd.DataFrame(columns=columns_order)
    else:
        df = pd.DataFrame(results)
        available_cols = [c for c in columns_order if c in df.columns]
        df = df[available_cols]

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    if not df.empty and "ផ្នែក" in df.columns:
        science_df = df[df["ផ្នែក"].astype(str).str.strip() == "វិទ្យាសាស្រ្ត"].copy()
        social_df = df[df["ផ្នែក"].astype(str).str.strip() == "វិទ្យាសាស្រ្តសង្គម"].copy()
    else:
        science_df = df.copy()
        social_df = pd.DataFrame(columns=columns_order)

    with pd.ExcelWriter(output_path, engine="openpyxl") as writer:
        science_df.to_excel(writer, sheet_name="វិទ្យាសាស្រ្ត", index=False)
        social_df.to_excel(writer, sheet_name="វិទ្យាសាស្រ្តសង្គម", index=False)

    return output_path
