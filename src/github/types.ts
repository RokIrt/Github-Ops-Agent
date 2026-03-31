export interface PrInfo {
  number: number;
  title: string;
  body: string;
  headRef: string;
  baseRef: string;
  url: string;
}

export interface IssueInfo {
  number: number;
  title: string;
  body: string;
  labels: string[];
  url: string;
}
