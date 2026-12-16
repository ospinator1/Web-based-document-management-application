import React, { useState } from 'react';
import { BuildingIcon, GlobeIcon, ChevronRightIcon, ChevronDownIcon } from './icons';

interface Department {
  id: number;
  name: string;
  documentCount?: number;
  userCount?: number;
  children?: Department[];
}

interface DepartmentTreeProps {
  departments: Department[];
  selectedDept: number | null;
  onSelect: (deptId: number | null) => void;
}

const DepartmentNode: React.FC<{
  dept: Department;
  level: number;
  selectedDept: number | null;
  onSelect: (deptId: number | null) => void;
}> = ({ dept, level, selectedDept, onSelect }) => {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = dept.children && dept.children.length > 0;

  return (
    <div className="tree-node">
      <div
        className={`tree-item ${selectedDept === dept.id ? 'active' : ''}`}
        style={{ paddingLeft: `${level * 16 + 12}px` }}
        onClick={() => onSelect(dept.id)}
      >
        {hasChildren ? (
          <button
            className="tree-toggle"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
          >
            {expanded ? <ChevronDownIcon size={12} /> : <ChevronRightIcon size={12} />}
          </button>
        ) : (
          <span className="tree-spacer" />
        )}
        <span className="tree-icon">
          <BuildingIcon size={14} />
        </span>
        <span className="tree-label">{dept.name}</span>
        {dept.userCount !== undefined && (
          <span className="tree-count">{dept.userCount}</span>
        )}
      </div>
      {hasChildren && expanded && (
        <div className="tree-children">
          {dept.children!.map((child) => (
            <DepartmentNode
              key={child.id}
              dept={child}
              level={level + 1}
              selectedDept={selectedDept}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const DepartmentTree: React.FC<DepartmentTreeProps> = ({
  departments,
  selectedDept,
  onSelect,
}) => {
  return (
    <div className="department-tree">
      <div
        className={`tree-item ${selectedDept === null ? 'active' : ''}`}
        onClick={() => onSelect(null)}
      >
        <span className="tree-spacer" />
        <span className="tree-icon">
          <GlobeIcon size={14} />
        </span>
        <span className="tree-label">Все отделы</span>
      </div>
      {departments.map((dept) => (
        <DepartmentNode
          key={dept.id}
          dept={dept}
          level={0}
          selectedDept={selectedDept}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};